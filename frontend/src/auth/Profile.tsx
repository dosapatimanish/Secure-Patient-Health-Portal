import type { Patient } from "../shared/data";
import { useSave } from "../shared/api";
import { Avatar } from "../shared/Avatar";
export function Profile({ patient: p }: { patient: Patient }) {
  const save = useSave();
  return (
    <div className="profile">
      <div className="card identity">
        <div className="cover" />
        <Avatar name={p.name} />
        <h2>{p.name}</h2>
        <p>Patient ID {p.id}</p>
      </div>
      <form
        className="card"
        onChange={() => save.reset()}
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate({
            path: "profile",
            body: Object.fromEntries(new FormData(e.currentTarget)),
          });
        }}
      >
        <h2>Contact details</h2>
        <p>How your care team reaches you.</p>
        <fieldset disabled={save.isPending}>
          <label>
            Email
            <input
              key={p.email}
              name="email"
              type="email"
              autoComplete="email"
              defaultValue={p.email}
              required
            />
          </label>
          <label>
            Phone
            <input
              key={p.phone}
              name="phone"
              type="tel"
              autoComplete="tel"
              defaultValue={p.phone}
              required
            />
          </label>
          <button>Save changes</button>
        </fieldset>
        <div role="status">
          {save.isPending
            ? "Saving…"
            : save.isError
              ? "Save failed. Try again."
              : save.isSuccess
                ? "Changes saved"
                : ""}
        </div>
      </form>
    </div>
  );
}
