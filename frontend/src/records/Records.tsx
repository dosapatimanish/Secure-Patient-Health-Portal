import { FileText, ChevronDown } from "lucide-react";
import type { MedicalRecord } from "../shared/data";
export function Records({ items }: { items: MedicalRecord[] }) {
  return items.length ? (
    <div className="list">
      {items.map((r) => (
        <details key={r.title}>
          <summary className="row">
            <span className="icon">
              <FileText size={20} />
            </span>
            <span className="grow">
              {r.title}
              <small>{r.date}</small>
            </span>
            <ChevronDown className="chevron" size={18} />
          </summary>
          <p className="more">
            {r.doctor} · {r.summary}
          </p>
        </details>
      ))}
    </div>
  ) : (
    <p className="empty">No records available.</p>
  );
}
