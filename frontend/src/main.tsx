import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "react-oidc-context";
import { oidcConfig } from "./auth/oidc";
import { AuthGate } from "./auth/AuthGate";
import App from "./App";
import { idleLimit, lastActivity } from "./auth/useIdleTimeout";
import { clearCache } from "./cache/store";
import { OfflineNotice } from "./pwa/OfflineNotice";
import { UpdatePrompt } from "./pwa/UpdatePrompt";
import "./style.css";
const root = createRoot(document.getElementById("root")!);
// The idle timeout may have passed while the portal was closed.
if (Date.now() - lastActivity() >= idleLimit) void clearCache().catch(() => {});

// The mock API runs in the browser in development only. The condition is fixed
// at build time, so none of it is included in the production bundle.
async function startMock() {
  if (!import.meta.env.DEV) return;
  const [{ setupWorker }, { handlers }] = await Promise.all([
    import("msw/browser"),
    import("./shared/mock"),
  ]);
  await setupWorker(...handlers()).start({ onUnhandledFrame: "bypass" });
}

startMock()
  .then(() => {
    root.render(
      <>
        <div className="banners">
          <OfflineNotice />
          <UpdatePrompt />
        </div>
        <AuthProvider {...oidcConfig}>
          <QueryClientProvider client={new QueryClient()}>
            <AuthGate>
              {(session) => (
                <BrowserRouter>
                  <App session={session} />
                </BrowserRouter>
              )}
            </AuthGate>
          </QueryClientProvider>
        </AuthProvider>
      </>,
    );
  })
  .catch(() =>
    root.render(
      <p role="alert">
        Demo service unavailable. Open on localhost with service workers enabled
        and reload.
      </p>,
    ),
  );
