package haven.portal;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.util.Arrays;
import javax.crypto.Cipher;
import org.springframework.stereotype.Component;

/** Encrypts a text column: plain in Java, ciphertext in the database. */
@Component
@Converter
class Encrypted implements AttributeConverter<String, byte[]> {
    private final Keys keys;

    Encrypted(Keys keys) {
        this.keys = keys;
    }

    @Override
    public byte[] convertToDatabaseColumn(String value) {
        if (value == null) {
            return null;
        }
        try {
            byte[] iv = Keys.newIv();
            return Keys.join(iv, Keys.gcm(Cipher.ENCRYPT_MODE, keys.database(), iv,
                    value.getBytes(StandardCharsets.UTF_8), null));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Could not encrypt a column", e);
        }
    }

    @Override
    public String convertToEntityAttribute(byte[] stored) {
        if (stored == null) {
            return null;
        }
        try {
            byte[] iv = Arrays.copyOf(stored, Keys.IV_BYTES);
            byte[] data = Arrays.copyOfRange(stored, Keys.IV_BYTES, stored.length);
            return new String(Keys.gcm(Cipher.DECRYPT_MODE, keys.database(), iv, data, null),
                    StandardCharsets.UTF_8);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Could not decrypt a column", e);
        }
    }
}
