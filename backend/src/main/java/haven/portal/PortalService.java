package haven.portal;

import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional
class PortalService {
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("MMM d, yyyy", Locale.US);
    private static final DateTimeFormatter TIME =
            DateTimeFormatter.ofPattern("MMM d, yyyy '·' h:mm a", Locale.US).withZone(ZoneOffset.UTC);

    record PatientView(String name, String id, String email, String phone) {}

    record AppointmentView(String doctor, String specialty, String date, String location) {}

    record RecordView(String title, String date, String doctor, String summary) {}

    record UserView(String name, String role, boolean active) {}

    record Portal(List<PatientView> patients, List<AppointmentView> appointments,
            List<RecordView> records, List<UserView> users) {}

    private final Users users;
    private final Patients patients;
    private final Appointments appointments;
    private final MedicalRecords records;
    private final Audit audit;

    PortalService(Users users, Patients patients, Appointments appointments,
            MedicalRecords records, Audit audit) {
        this.users = users;
        this.patients = patients;
        this.appointments = appointments;
        this.records = records;
        this.audit = audit;
    }

    /** A valid token is not enough: the account must be known here and enabled. */
    UUID activeAccount(String subject) {
        try {
            UUID id = UUID.fromString(subject);
            if (users.findById(id).filter(u -> u.active).isPresent()) {
                return id;
            }
        } catch (IllegalArgumentException e) {
            // Not one of our subjects.
        }
        throw new ResponseStatusException(HttpStatus.FORBIDDEN);
    }

    /** Only what the caller's roles and ownership allow. */
    Portal view(UUID user, Set<String> roles) {
        List<Patient> visible = new ArrayList<>();
        List<Appointment> visits = List.of();
        List<MedicalRecord> history = List.of();

        if (roles.contains("patient")) {
            Patient own = own(user);
            visible.add(own);
            visits = appointments.findByPatientIdAndStartsAtAfterOrderByStartsAt(own.id, Instant.now());
            history = records.findByPatientIdOrderByRecordedOnDesc(own.id);
        }
        if (roles.contains("doctor")) {
            // The caller's own entry stays first: the patient screens rely on it.
            for (Patient p : patients.assignedTo(user)) {
                if (visible.stream().noneMatch(v -> v.id.equals(p.id))) {
                    visible.add(p);
                }
            }
        }
        List<AppUser> accounts = roles.contains("admin") ? users.findAllByOrderByPosition() : List.of();

        String who = user.toString();
        audit.record(who, "read", "patient", visible.stream().map(p -> p.code).toList());
        audit.record(who, "read", "appointment", visits.stream().map(a -> a.id).toList());
        audit.record(who, "read", "medical_record", history.stream().map(r -> r.id).toList());
        audit.record(who, "read", "user", accounts.stream().map(u -> u.id).toList());

        return new Portal(
                visible.stream().map(p -> new PatientView(p.name, p.code, p.email, p.phone)).toList(),
                visits.stream().map(a -> new AppointmentView(
                        a.doctor, a.specialty, TIME.format(a.startsAt), a.location)).toList(),
                history.stream().map(r -> new RecordView(
                        r.title, DAY.format(r.recordedOn), r.doctor, r.summary)).toList(),
                accounts.stream().map(u -> new UserView(u.name, u.role, u.active)).toList());
    }

    void updateContact(UUID user, String email, String phone) {
        Patient own = own(user);
        own.email = email;
        own.phone = phone;
        audit.record(user.toString(), "update", "patient", List.of(own.code));
    }

    void setActive(UUID admin, int index, boolean active) {
        List<AppUser> accounts = users.findAllByOrderByPosition();
        if (index < 0 || index >= accounts.size()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        AppUser target = accounts.get(index);
        if (target.id.equals(admin) && !active) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You cannot disable yourself");
        }
        target.active = active;
        audit.record(admin.toString(), active ? "enable" : "disable", "user", List.of(target.id));
    }

    private Patient own(UUID user) {
        return patients.findByUserId(user)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN));
    }
}
