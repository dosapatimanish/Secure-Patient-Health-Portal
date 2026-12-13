import { Link } from "react-router";
import { ArrowRight, CalendarDays, FileText, Activity } from "lucide-react";
import { day, type Portal } from "./shared/data";
import { Appointments } from "./appointments/Appointments";
import { Records } from "./records/Records";
export function Dashboard({ data }: { data: Portal }) {
  const { appointments, records } = data;
  const next = appointments[0];
  const stats = [
    ["Upcoming visits", appointments.length, CalendarDays],
    ["Health records", records.length, FileText],
    ["Latest update", records[0]?.date ?? "None", Activity],
  ] as const;
  return (
    <>
      <div className="hero">
        <span className="pill">{day(0)}</span>
        <h2>Welcome back, {data.patients[0].name.split(" ")[0]}!</h2>
        <p>
          {next
            ? `Your next visit is ${next.specialty.toLowerCase()} with ${next.doctor} on ${next.date}.`
            : "Here’s your health overview for today."}
        </p>
        <Link className="button light" to="/profile">
          View profile <ArrowRight size={16} />
        </Link>
      </div>
      <div className="stats">
        {stats.map(([label, value, Icon]) => (
          <div className="card stat" key={label}>
            <span className="icon">
              <Icon size={20} />
            </span>
            <div>
              <p>{label}</p>
              <strong>{value}</strong>
            </div>
          </div>
        ))}
      </div>
      <div className="grid">
        <section className="card">
          <div className="heading">
            <h2>Upcoming appointments</h2>
            <Link to="/appointments">View all</Link>
          </div>
          <Appointments items={appointments.slice(0, 2)} />
        </section>
        <section className="card">
          <div className="heading">
            <h2>Recent records</h2>
            <Link to="/records">View all</Link>
          </div>
          <Records items={records.slice(0, 3)} />
        </section>
      </div>
    </>
  );
}
