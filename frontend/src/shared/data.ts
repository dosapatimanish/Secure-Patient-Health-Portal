export interface Patient {
  name: string;
  id: string;
  email: string;
  phone: string;
}
export interface Appointment {
  doctor: string;
  specialty: string;
  date: string;
  location: string;
}
export interface MedicalRecord {
  title: string;
  date: string;
  doctor: string;
  summary: string;
}
export interface User {
  name: string;
  role: "Patient" | "Doctor" | "Admin";
  active: boolean;
}
export interface Portal {
  patients: Patient[];
  appointments: Appointment[];
  records: MedicalRecord[];
  users: User[];
}
export function day(offset: number) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
export function demo(): Portal {
  const patients = ["Maya Patel", "Leo Brooks", "Amara Reed", "Eli Chen"].map(
    (name, i) => ({
      name,
      id: "PT-104" + i,
      email: name.split(" ")[0].toLowerCase() + "@example.com",
      phone: "202-555-010" + i,
    }),
  );
  return {
    patients,
    appointments: [
      {
        doctor: "Dr. Sarah Kim",
        specialty: "Primary care",
        date: day(3) + " · 10:30 AM",
        location: "West Clinic, Room 204",
      },
      {
        doctor: "Dr. James Ellis",
        specialty: "Dermatology",
        date: day(9) + " · 2:00 PM",
        location: "Video visit",
      },
    ],
    records: [
      {
        title: "Complete blood count",
        doctor: "Dr. Sarah Kim",
        date: day(-2),
        summary: "Lab report received and reviewed by the care team.",
      },
      {
        title: "Annual checkup",
        doctor: "Dr. Sarah Kim",
        date: day(-14),
        summary: "Routine exam completed. Follow-up visit scheduled.",
      },
      {
        title: "Skin consultation",
        doctor: "Dr. James Ellis",
        date: day(-42),
        summary: "Initial consultation completed at West Clinic.",
      },
    ],
    users: [
      { name: patients[0].name, role: "Patient", active: true },
      { name: "Dr. Sarah Kim", role: "Doctor", active: true },
      { name: "Alex Green", role: "Admin", active: true },
    ],
  };
}
