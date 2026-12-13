export const roles = ["patient", "doctor", "admin"] as const;
export type Role = (typeof roles)[number];
export interface Session {
  userId: string;
  name: string;
  roles: Role[];
  signOut: () => void;
}
interface Claims {
  sub?: string;
  exp?: number;
  realm_access?: { roles?: string[] };
}
// Reads a JWT without verifying it. Only the server can trust a token.
export function readClaims(token = ""): Claims | undefined {
  try {
    const body = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return undefined;
  }
}
export function rolesOf(token?: string): Role[] {
  const granted = readClaims(token)?.realm_access?.roles ?? [];
  return roles.filter((role) => granted.includes(role));
}
