package haven.portal;

import java.security.GeneralSecurityException;
import java.util.Base64;
import java.util.List;
import javax.crypto.Cipher;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

/** The wire format shared with frontend/src/shared/envelope.ts. */
@Component
class Envelopes {
    static final String KEY_ID = "k1";

    record Envelope(String kid, String iv, String data) {}

    /** What a body belongs to. Authenticated, so it cannot be replayed elsewhere. */
    record Exchange(String direction, String method, String path, String user) {}

    private final Keys keys;
    private final JsonMapper json;

    Envelopes(Keys keys, JsonMapper json) {
        this.keys = keys;
        this.json = json;
    }

    Envelope seal(Object value, Exchange exchange) {
        try {
            byte[] iv = Keys.newIv();
            byte[] data = Keys.gcm(Cipher.ENCRYPT_MODE, key(exchange.user()), iv,
                    json.writeValueAsBytes(value), context(exchange));
            var base64 = Base64.getEncoder();
            return new Envelope(KEY_ID, base64.encodeToString(iv), base64.encodeToString(data));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Could not seal a response", e);
        }
    }

    /** Refuses anything tampered with, plain, or meant for another request. */
    <T> T open(Envelope envelope, Exchange exchange, Class<T> type) {
        if (envelope == null || !KEY_ID.equals(envelope.kid())
                || envelope.iv() == null || envelope.data() == null) {
            throw refused();
        }
        try {
            var base64 = Base64.getDecoder();
            byte[] iv = base64.decode(envelope.iv());
            if (iv.length != Keys.IV_BYTES) {
                throw refused();
            }
            byte[] plain = Keys.gcm(Cipher.DECRYPT_MODE, key(exchange.user()), iv,
                    base64.decode(envelope.data()), context(exchange));
            return json.readValue(plain, type);
        } catch (GeneralSecurityException | IllegalArgumentException | JacksonException e) {
            throw refused();
        }
    }

    private static ResponseStatusException refused() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unreadable payload");
    }

    private SecretKeySpec key(String user) {
        return new SecretKeySpec(keys.userKey("payload", user), "AES");
    }

    // Must match JSON.stringify([kid, direction, method, path, user]) in the client.
    private byte[] context(Exchange e) {
        return json.writeValueAsBytes(List.of(KEY_ID, e.direction(), e.method(), e.path(), e.user()));
    }
}
