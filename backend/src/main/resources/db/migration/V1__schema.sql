-- bytea columns hold AES-GCM ciphertext: 12-byte IV followed by data and tag.
create table app_user (
    id uuid primary key,              -- the Keycloak subject
    position integer not null unique, -- stable order in the admin list
    name bytea not null,
    role varchar(16) not null check (role in ('Patient', 'Doctor', 'Admin')),
    active boolean not null
);

create table patient (
    id bigint generated always as identity primary key,
    code varchar(16) not null unique,
    user_id uuid unique references app_user (id),
    name bytea not null,
    email bytea not null,
    phone bytea not null
);

create table doctor_patient (
    doctor_id uuid not null references app_user (id),
    patient_id bigint not null references patient (id),
    primary key (doctor_id, patient_id)
);

create table appointment (
    id bigint generated always as identity primary key,
    patient_id bigint not null references patient (id),
    starts_at timestamp with time zone not null,
    doctor bytea not null,
    specialty bytea not null,
    location bytea not null
);
create index appointment_patient on appointment (patient_id, starts_at);

create table medical_record (
    id bigint generated always as identity primary key,
    patient_id bigint not null references patient (id),
    recorded_on date not null,
    doctor bytea not null,
    title bytea not null,
    summary bytea not null
);
create index medical_record_patient on medical_record (patient_id, recorded_on);
