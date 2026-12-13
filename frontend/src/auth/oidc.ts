import {
  InMemoryWebStorage,
  WebStorageStateStore,
  type User,
} from "oidc-client-ts";
import type { AuthProviderProps } from "react-oidc-context";
// Authorization code flow with PKCE (S256, the library default). No client secret.
export const oidcConfig: AuthProviderProps = {
  // The Docker build points this at Keycloak behind HTTPS.
  authority:
    import.meta.env.VITE_OIDC_AUTHORITY ?? "http://localhost:8180/realms/haven",
  client_id: "haven-portal",
  redirect_uri: location.origin + "/",
  post_logout_redirect_uri: location.origin + "/",
  scope: "openid profile email",
  // Tokens stay in memory. Only the one-time PKCE state survives the redirect.
  userStore: new WebStorageStateStore({ store: new InMemoryWebStorage() }),
  stateStore: new WebStorageStateStore({ store: sessionStorage }),
  automaticSilentRenew: true,
  onSigninCallback: (user?: User) => {
    const state = user?.state as { returnTo?: string } | undefined;
    history.replaceState(null, "", state?.returnTo ?? "/");
  },
};
