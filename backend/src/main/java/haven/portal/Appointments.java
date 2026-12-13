package haven.portal;

import java.time.Instant;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

interface Appointments extends JpaRepository<Appointment, Long> {
    List<Appointment> findByPatientIdAndStartsAtAfterOrderByStartsAt(Long patientId, Instant now);
}
