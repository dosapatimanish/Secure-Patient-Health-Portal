package haven.portal;

import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.time.LocalDate;

@Entity
class MedicalRecord {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;
    Long patientId;
    LocalDate recordedOn;
    @Convert(converter = Encrypted.class)
    String doctor;
    @Convert(converter = Encrypted.class)
    String title;
    @Convert(converter = Encrypted.class)
    String summary;

    protected MedicalRecord() {}

    MedicalRecord(Long patientId, LocalDate recordedOn, String doctor, String title, String summary) {
        this.patientId = patientId;
        this.recordedOn = recordedOn;
        this.doctor = doctor;
        this.title = title;
        this.summary = summary;
    }
}
