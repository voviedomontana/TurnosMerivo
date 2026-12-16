/**
 * Accepts what people actually paste ("@user", "user", a profile link) and
 * returns the plain handle, or null when it cannot be one. The database
 * validates the same characters again.
 */
export function instagramHandle(value: string): string | null {
  const handle = value
    .trim()
    .replace(/^(https?:\/\/)?(www\.|m\.)?instagram\.com\//i, "")
    .replace(/[/?#].*$/, "")
    .replace(/^@\s*/, "");
  return /^[A-Za-z0-9_.]{1,30}$/.test(handle) ? handle : null;
}
