package haven.portal;

import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.time.Instant;

@Entity
class Appointment {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;
    Long patientId;
    Instant startsAt;
    @Convert(converter = Encrypted.class)
    String doctor;
    @Convert(converter = Encrypted.class)
    String specialty;
    @Convert(converter = Encrypted.class)
    String location;

    protected Appointment() {}

    Appointment(Long patientId, Instant startsAt, String doctor, String specialty, String location) {
        this.patientId = patientId;
        this.startsAt = startsAt;
        this.doctor = doctor;
        this.specialty = specialty;
        this.location = location;
    }
}
