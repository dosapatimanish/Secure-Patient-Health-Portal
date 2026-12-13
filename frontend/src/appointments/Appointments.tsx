import { Stethoscope, MapPin, Video, Clock } from "lucide-react";
import type { Appointment } from "../shared/data";
export function Appointments({ items }: { items: Appointment[] }) {
  return items.length ? (
    <div className="list">
      {items.map((a) => {
        const [date, time] = a.date.split(" · ");
        const [month, dayOfMonth] = date.split(" ");
        const video = a.location === "Video visit";
        return (
          <article className="visit" key={a.date}>
            <time aria-label={date}>
              <span>{month}</span>
              <strong>{dayOfMonth.replace(",", "")}</strong>
            </time>
            <div className="grow">
              <h3>{a.specialty}</h3>
              <p>{a.doctor}</p>
              <ul className="meta">
                <li>
                  <Clock size={14} /> {time}
                </li>
                <li>
                  <MapPin size={14} /> {a.location}
                </li>
              </ul>
            </div>
            <span className={video ? "chip blue" : "chip"}>
              {video ? <Video size={14} /> : <Stethoscope size={14} />}
              {video ? "Online" : "In person"}
            </span>
          </article>
        );
      })}
    </div>
  ) : (
    <p className="empty">No upcoming appointments.</p>
  );
}
