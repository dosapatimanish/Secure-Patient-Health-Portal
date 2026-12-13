import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { hasAuthParams, useAuth } from "react-oidc-context";
import { useQueryClient } from "@tanstack/react-query";
import { setAuth } from "../shared/api";
import { clearCache } from "../cache/store";
import { rolesOf, type Session } from "./session";
import { useIdleTimeout } from "./useIdleTimeout";
import { useOnline } from "../pwa/useOnline";

const signInState = () => ({ state: { returnTo: location.pathname } });

export function AuthGate({
  children,
}: {
  children: (session: Session) => ReactNode;
}) {
  const auth = useAuth();
  const client = useQueryClient();
  const [ended, setEnded] = useState(false);
  const online = useOnline();
  const token = useRef<string>(undefined);
  token.current = auth.user?.access_token;
  const renewing = useRef<Promise<string | undefined>>(undefined);
  const { removeUser, signinRedirect, signinSilent, signoutRedirect, events } =
    auth;
  const channel = useRef<BroadcastChannel>(undefined);

  const expire = useCallback(() => {
    setEnded(true);
    client.clear();
    void clearCache().catch(() => {});
    void removeUser();
  }, [client, removeUser]);

  // Set during render: child queries start before parent effects would run.
  setAuth({
    token: () => token.current,
    renew: () =>
      (renewing.current ??= signinSilent()
        .then((user) => (token.current = user?.access_token))
        .finally(() => (renewing.current = undefined))),
    expire,
  });

  useEffect(() => events.addAccessTokenExpired(expire), [events, expire]);

  // Signing out in one tab ends the others, so they cannot refill the cache.
  useEffect(() => {
    const other = new BroadcastChannel("haven-auth");
    other.onmessage = expire;
    channel.current = other;
    return () => other.close();
  }, [expire]);

  const signOut = async () => {
    channel.current?.postMessage("signed-out");
    await clearCache().catch(() => {});
    await signoutRedirect();
  };

  const signedOut =
    online &&
    !auth.isAuthenticated &&
    !auth.isLoading &&
    !auth.activeNavigator &&
    !auth.error &&
    !ended;
  useEffect(() => {
    if (signedOut && !hasAuthParams()) void signinRedirect(signInState());
  }, [signedOut, signinRedirect]);

  const retry = () => {
    history.replaceState(null, "", location.pathname);
    void signinRedirect(signInState());
  };

  if (auth.isAuthenticated && !ended)
    return (
      <SignedIn
        children={children}
        session={{
          userId: auth.user?.profile.sub ?? "",
          name: auth.user?.profile.name ?? "Signed in",
          roles: rolesOf(auth.user?.access_token),
          signOut: () => void signOut(),
        }}
      />
    );
  // The app itself loads offline, but signing in needs the network.
  if (!online)
    return (
      <div className="gate">
        <h1>Haven</h1>
        <p>Sign-in needs a connection.</p>
      </div>
    );
  if (ended || auth.error)
    return (
      <div className="gate" role="alert">
        <p>
          {ended
            ? "Your session ended."
            : "Sign-in is unavailable. Check that Keycloak is running."}
        </p>
        <button onClick={retry}>{ended ? "Sign in again" : "Try again"}</button>
      </div>
    );
  return (
    <p className="gate loading" role="status">
      Signing you in…
    </p>
  );
}

function SignedIn({
  session,
  children,
}: {
  session: Session;
  children: (session: Session) => ReactNode;
}) {
  useIdleTimeout(session.signOut);
  return children(session);
}
