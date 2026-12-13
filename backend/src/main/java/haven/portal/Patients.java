package haven.portal;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

/** Every lookup starts from the signed-in user, never from an ID in the request. */
interface Patients extends JpaRepository<Patient, Long> {
    Optional<Patient> findByUserId(UUID userId);

    @Query(nativeQuery = true, value = """
            select p.* from patient p
            join doctor_patient d on d.patient_id = p.id
            where d.doctor_id = ?1
            order by p.code
            """)
    List<Patient> assignedTo(UUID doctorId);
}
