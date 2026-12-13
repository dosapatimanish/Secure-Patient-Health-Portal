package haven.portal;

import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.util.UUID;

@Entity
class Patient {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;
    String code;
    UUID userId;
    @Convert(converter = Encrypted.class)
    String name;
    @Convert(converter = Encrypted.class)
    String email;
    @Convert(converter = Encrypted.class)
    String phone;

    protected Patient() {}

    Patient(String code, UUID userId, String name, String email, String phone) {
        this.code = code;
        this.userId = userId;
        this.name = name;
        this.email = email;
        this.phone = phone;
    }
}
