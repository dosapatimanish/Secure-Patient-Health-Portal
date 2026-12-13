package haven.portal;

import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.util.UUID;

@Entity
class AppUser {
    @Id
    UUID id;
    int position;
    @Convert(converter = Encrypted.class)
    String name;
    String role;
    boolean active;

    protected AppUser() {}

    AppUser(UUID id, int position, String name, String role) {
        this.id = id;
        this.position = position;
        this.name = name;
        this.role = role;
        this.active = true;
    }
}
