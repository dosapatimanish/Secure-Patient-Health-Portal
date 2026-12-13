import type { User } from "../shared/data";
import { useSave } from "../shared/api";
import { Avatar } from "../shared/Avatar";
export function Users({ users }: { users: User[] }) {
  const save = useSave();
  const active = users.filter((u) => u.active).length;
  return (
    <>
      <div className="heading">
        <h2>Team and patients</h2>
        <span className="chip">
          {active} of {users.length} active
        </span>
      </div>
      {!users.length && <p className="empty">No users.</p>}
      <div className="list">
        {users.map((u, i) => (
          <article key={u.name} className={u.active ? "row" : "row inactive"}>
            <Avatar name={u.name} />
            <div className="grow">
              <h3>{u.name}</h3>
              <p className="status">
                {u.role} · {u.active ? "Active" : "Inactive"}
              </p>
            </div>
            <button
              className={u.active ? "danger" : undefined}
              disabled={save.isPending}
              aria-label={(u.active ? "Disable " : "Enable ") + u.name}
              onClick={() =>
                save.mutate({ path: "users/" + i, body: { active: !u.active } })
              }
            >
              {u.active ? "Disable" : "Enable"}
            </button>
          </article>
        ))}
      </div>
      {save.isError && <p role="alert">Update failed. Try again.</p>}
    </>
  );
}
