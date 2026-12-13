import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "react-oidc-context";
import { setupWorker } from "msw/browser";
import { handlers } from "./shared/mock";
import { oidcConfig } from "./auth/oidc";
import { AuthGate } from "./auth/AuthGate";
import App from "./App";
import "./style.css";
const root = createRoot(document.getElementById("root")!);
setupWorker(...handlers())
  .start({ onUnhandledFrame: "bypass" })
  .then(() => {
    root.render(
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
      </AuthProvider>,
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
