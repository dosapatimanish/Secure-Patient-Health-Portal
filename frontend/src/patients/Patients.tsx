import { useState } from "react";
import { Mail, Phone, Search } from "lucide-react";
import type { Patient } from "../shared/data";
import { Avatar } from "../shared/Avatar";
export function Patients({ patients }: { patients: Patient[] }) {
  const [term, set] = useState("");
  const list = patients.filter((p) =>
    (p.name + " " + p.id).toLowerCase().includes(term.trim().toLowerCase()),
  );
  return (
    <>
      <div className="toolbar">
        <label className="search">
          <span className="sr">Search patients</span>
          <Search size={18} />
          <input
            type="search"
            placeholder="Search by name or patient ID"
            value={term}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <p role="status">
          {list.length
            ? `${list.length} ${list.length === 1 ? "patient" : "patients"}`
            : "No patients found."}
        </p>
      </div>
      <div className="cards">
        {list.map((p) => (
          <article className="card person" key={p.id}>
            <Avatar name={p.name} />
            <h3>{p.name}</h3>
            <span className="chip">{p.id}</span>
            <div className="contact">
              <a href={"mailto:" + p.email}>
                <Mail size={16} /> {p.email}
              </a>
              <a href={"tel:" + p.phone}>
                <Phone size={16} /> {p.phone}
              </a>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
