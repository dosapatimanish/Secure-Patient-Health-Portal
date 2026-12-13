package haven.portal;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

interface Users extends JpaRepository<AppUser, UUID> {
    List<AppUser> findAllByOrderByPosition();
}
