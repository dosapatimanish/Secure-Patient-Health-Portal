import {
  NavLink,
  Link,
  Routes,
  Route,
  useLocation,
  Navigate,
} from "react-router";
import { lazy, Suspense, useEffect } from "react";
import {
  HeartPulse,
  LayoutDashboard,
  CalendarDays,
  Files,
  UserRound,
  UsersRound,
  ShieldCheck,
  LogOut,
} from "lucide-react";
import { usePortal } from "./cache/usePortal";
import { PayloadError } from "./shared/envelope";
import type { Session } from "./auth/session";
import { Avatar } from "./shared/Avatar";
// Each screen is its own chunk, fetched when first shown.
const Dashboard = lazy(() =>
  import("./Dashboard").then((m) => ({ default: m.Dashboard })),
);
const Profile = lazy(() =>
  import("./auth/Profile").then((m) => ({ default: m.Profile })),
);
const Users = lazy(() =>
  import("./admin/Users").then((m) => ({ default: m.Users })),
);
const Patients = lazy(() =>
  import("./patients/Patients").then((m) => ({ default: m.Patients })),
);
const Records = lazy(() =>
  import("./records/Records").then((m) => ({ default: m.Records })),
);
const Appointments = lazy(() =>
  import("./appointments/Appointments").then((m) => ({
    default: m.Appointments,
  })),
);
const pages = [
  ["/", "Dashboard", LayoutDashboard, "Your health at a glance", "patient"],
  [
    "/appointments",
    "Appointments",
    CalendarDays,
    "Your scheduled visits",
    "patient",
  ],
  ["/records", "Medical records", Files, "Results and visit notes", "patient"],
  ["/profile", "Profile", UserRound, "Manage your details", "patient"],
  [
    "/patients",
    "Patient list",
    UsersRound,
    "Find a patient and get in touch",
    "doctor",
  ],
  ["/admin", "User admin", ShieldCheck, "Control who has access", "admin"],
] as const;
export default function App({ session }: { session: Session }) {
  const { pathname } = useLocation();
  const { data, fromCache, isError, error, refetch } = usePortal(
    session.userId,
    session.roles,
  );
  const allowed = pages.filter((p) => session.roles.includes(p[4]));
  const home = allowed[0]?.[0];
  const reason = error instanceof PayloadError ? error.message + " " : "";
  const patient = session.roles.includes("patient")
    ? data?.patients[0]
    : undefined;
  const name = patient?.name ?? session.name;
  const match = pages.find(([path]) => path === pathname);
  const page = allowed.find(([path]) => path === pathname);
  // "/" is the patient dashboard; other roles are sent to their own first page.
  const denied = !!match && !page && pathname !== "/";
  const title = denied ? "Access denied" : page?.[1];
  useEffect(() => {
    document.title = title ? `${title} · Haven` : "Haven Health Portal";
    document.documentElement.scrollTop = 0;
  }, [title]);
  return (
    <>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <aside>
        <div className="brand">
          <span className="logo">
            <HeartPulse size={22} />
          </span>
          Haven
        </div>
        <nav aria-label="Main">
          {allowed.map(([path, name, Icon, , role], i) => (
            <div key={path}>
              {allowed[i - 1]?.[4] !== role && (
                <small>{role[0].toUpperCase() + role.slice(1)}</small>
              )}
              <NavLink to={path}>
                <Icon size={20} />
                {name}
              </NavLink>
            </div>
          ))}
        </nav>
        <footer>
          <span className="dot" /> Demo mode · Fictional data
        </footer>
      </aside>
      <main id="content" tabIndex={-1}>
        <header>
          <div>
            <h1>{title}</h1>
            <p>{page?.[3]}</p>
          </div>
          <div className="account">
            {patient ? (
              <Link
                className="user"
                to="/profile"
                aria-label={"Profile of " + name}
              >
                <Avatar name={name} />
                <span>{name}</span>
              </Link>
            ) : (
              <div className="user">
                <Avatar name={name} />
                <span>{name}</span>
              </div>
            )}
            <button className="quiet" onClick={session.signOut}>
              <LogOut size={16} /> Sign out
            </button>
          </div>
        </header>
        {!home ? (
          <p className="empty">Your account has no portal role.</p>
        ) : denied ? (
          <div className="card empty">
            <p>You don’t have access to this page.</p>
            <Link to={home}>Go to your home page</Link>
          </div>
        ) : !match || !page ? (
          <Navigate replace to={home} />
        ) : isError && !data ? (
          <div role="alert">
            Unable to load portal. {reason}
            <button onClick={() => refetch()}>Retry</button>
          </div>
        ) : !data ? (
          <p className="loading" role="status">
            Loading portal…
          </p>
        ) : page[4] === "patient" && !patient ? (
          <p className="empty">No patient profile available.</p>
        ) : (
          <div className="page" key={pathname}>
            {isError ? (
              <div role="alert">
                Couldn’t refresh. {reason}Showing saved data.{" "}
                <button onClick={() => refetch()}>Retry</button>
              </div>
            ) : (
              fromCache && (
                <p className="notice" role="status">
                  Showing saved data while updating…
                </p>
              )
            )}
            <Suspense
              fallback={
                <p className="loading" role="status">
                  Loading page…
                </p>
              }
            >
              <Routes>
                <Route path="/" element={<Dashboard data={data} />} />
                <Route
                  path="/appointments"
                  element={
                    <section className="card">
                      <div className="heading">
                        <h2>Upcoming appointments</h2>
                      </div>
                      <Appointments items={data.appointments} />
                    </section>
                  }
                />
                <Route
                  path="/records"
                  element={
                    <section className="card">
                      <Records items={data.records} />
                    </section>
                  }
                />
                <Route
                  path="/profile"
                  element={<Profile patient={patient!} />}
                />
                <Route
                  path="/patients"
                  element={<Patients patients={data.patients} />}
                />
                <Route
                  path="/admin"
                  element={
                    <section className="card">
                      <Users users={data.users} />
                    </section>
                  }
                />
              </Routes>
            </Suspense>
          </div>
        )}
      </main>
    </>
  );
}
