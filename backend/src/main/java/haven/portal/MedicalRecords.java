package haven.portal;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

interface MedicalRecords extends JpaRepository<MedicalRecord, Long> {
    List<MedicalRecord> findByPatientIdOrderByRecordedOnDesc(Long patientId);
}
