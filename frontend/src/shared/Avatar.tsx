export function Avatar({ name }: { name: string }) {
  const initials = name
    .replace(/^Dr\.\s+/, "")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2);
  return <i aria-hidden="true">{initials}</i>;
}
