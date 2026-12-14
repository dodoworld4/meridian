/** Owner access: emails listed in OWNER_EMAILS (comma-separated) can open /owner. */
export function isOwner(user: { email: string } | null | undefined): boolean {
  if (!user) return false;
  const owners = (process.env.OWNER_EMAILS || "")
    .split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return owners.includes(user.email.toLowerCase());
}

export function isPrimaryOwner(user: { email: string } | null | undefined): boolean {
  return isOwner(user) && user?.email.trim().toLowerCase() === "sdgsyash007@gmail.com";
}
