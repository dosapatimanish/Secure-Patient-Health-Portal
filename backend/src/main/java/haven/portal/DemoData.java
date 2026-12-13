package haven.portal;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Fictional data. Written through JPA, not SQL, so columns are encrypted. */
@Component
class DemoData implements ApplicationRunner {
    // These match the user IDs in keycloak/realm.json.
    static final UUID PATIENT = UUID.fromString("11111111-1111-4111-8111-111111111111");
    static final UUID DOCTOR = UUID.fromString("22222222-2222-4222-8222-222222222222");
    static final UUID ADMIN = UUID.fromString("33333333-3333-4333-8333-333333333333");

    private final Users users;
    private final Patients patients;
    private final Appointments appointments;
    private final MedicalRecords records;
    private final JdbcTemplate jdbc;
    private final boolean enabled;

    DemoData(Users users, Patients patients, Appointments appointments, MedicalRecords records,
            JdbcTemplate jdbc, @Value("${haven.demo-data:false}") boolean enabled) {
        this.users = users;
        this.patients = patients;
        this.appointments = appointments;
        this.records = records;
        this.jdbc = jdbc;
        this.enabled = enabled;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!enabled || users.count() > 0) {
            return;
        }
        users.saveAllAndFlush(List.of(
                new AppUser(PATIENT, 0, "Maya Patel", "Patient"),
                new AppUser(DOCTOR, 1, "Dr. Sarah Kim", "Doctor"),
                new AppUser(ADMIN, 2, "Alex Green", "Admin")));

        Patient maya = add("PT-1040", PATIENT, "Maya Patel", "maya@example.com", "202-555-0100");
        Patient leo = add("PT-1041", null, "Leo Brooks", "leo@example.com", "202-555-0101");
        Patient amara = add("PT-1042", null, "Amara Reed", "amara@example.com", "202-555-0102");
        Patient eli = add("PT-1043", null, "Eli Chen", "eli@example.com", "202-555-0103");
        // Eli is deliberately not assigned: the doctor must not see them.
        for (Patient p : List.of(maya, leo, amara)) {
            jdbc.update("insert into doctor_patient (doctor_id, patient_id) values (?, ?)", DOCTOR, p.id);
        }

        visit(maya, 3, LocalTime.of(10, 30), "Dr. Sarah Kim", "Primary care", "West Clinic, Room 204");
        visit(maya, 9, LocalTime.of(14, 0), "Dr. James Ellis", "Dermatology", "Video visit");
        visit(eli, 5, LocalTime.of(9, 0), "Dr. James Ellis", "Dermatology", "East Clinic, Room 1");

        note(maya, 2, "Dr. Sarah Kim", "Complete blood count", "Lab report received and reviewed by the care team.");
        note(maya, 14, "Dr. Sarah Kim", "Annual checkup", "Routine exam completed. Follow-up visit scheduled.");
        note(maya, 42, "Dr. James Ellis", "Skin consultation", "Initial consultation completed at West Clinic.");
        note(eli, 7, "Dr. James Ellis", "Allergy review", "Seasonal allergy reviewed.");
    }

    private Patient add(String code, UUID user, String name, String email, String phone) {
        return patients.saveAndFlush(new Patient(code, user, name, email, phone));
    }

    private void visit(Patient p, int daysAhead, LocalTime time, String doctor, String specialty, String place) {
        var at = LocalDate.now(ZoneOffset.UTC).plusDays(daysAhead).atTime(time).toInstant(ZoneOffset.UTC);
        appointments.save(new Appointment(p.id, at, doctor, specialty, place));
    }

    private void note(Patient p, int daysAgo, String doctor, String title, String summary) {
        var on = LocalDate.now(ZoneOffset.UTC).minusDays(daysAgo);
        records.save(new MedicalRecord(p.id, on, doctor, title, summary));
    }
}
