package haven.portal;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** AES-GCM and the two master keys. Neither master key ever leaves the server. */
@Component
class Keys {
    static final int IV_BYTES = 12;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final byte[] payloadMaster;
    private final SecretKeySpec database;

    Keys(@Value("${haven.payload-key}") String payloadKey, @Value("${haven.db-key}") String dbKey) {
        payloadMaster = master(payloadKey, "HAVEN_PAYLOAD_KEY");
        database = new SecretKeySpec(master(dbKey, "HAVEN_DB_KEY"), "AES");
    }

    private static byte[] master(String base64, String name) {
        byte[] key = Base64.getDecoder().decode(base64.trim());
        if (key.length != 32) {
            throw new IllegalStateException(name + " must be 32 bytes, base64 encoded");
        }
        return key;
    }

    /** A different key for every user and purpose, so none needs to be stored. */
    byte[] userKey(String purpose, String user) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(payloadMaster, "HmacSHA256"));
            return mac.doFinal((purpose + ":" + user).getBytes(StandardCharsets.UTF_8));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    SecretKeySpec database() {
        return database;
    }

    static byte[] newIv() {
        byte[] iv = new byte[IV_BYTES];
        RANDOM.nextBytes(iv);
        return iv;
    }

    static byte[] gcm(int mode, SecretKeySpec key, byte[] iv, byte[] input, byte[] context)
            throws GeneralSecurityException {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(mode, key, new GCMParameterSpec(128, iv));
        if (context != null) {
            cipher.updateAAD(context);
        }
        return cipher.doFinal(input);
    }

    static byte[] join(byte[] iv, byte[] data) {
        byte[] joined = Arrays.copyOf(iv, iv.length + data.length);
        System.arraycopy(data, 0, joined, iv.length, data.length);
        return joined;
    }
}
