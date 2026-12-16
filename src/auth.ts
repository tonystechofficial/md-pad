// Pure edit-key logic: no database, no network. Tested in test/auth.test.ts.
//
// md-pad is public by default. Reading a note is always open (a note is reached
// by its own unguessable link). Listing, search, create, update and delete are
// gated by canEdit(): with no EDIT_TOKEN configured the pad is fully public and
// anyone may edit; once EDIT_TOKEN is set the pad is locked, and only a request
// carrying the matching key may list or write. Setting or removing that secret
// is the whole lock/unlock switch — no redeploy needed.
//
// The key check itself (isAuthorized) follows Cloudflare's "protect against
// timing attacks" guidance — hash both sides first so the comparison is over a
// fixed 32-byte length — but compares the digests with a portable constant-time
// loop instead of the non-standard crypto.subtle.timingSafeEqual, so the exact
// same code runs under Node (vitest) and under workerd. Comparing digests means
// neither the token's length nor the length of its matching prefix leaks through
// timing.

/** Parse a bearer token from an Authorization header value, or null. */
export function bearerToken(header: string | null): string | null {
  if (!header) return null;
  const match = /^\s*Bearer\s+(\S.*?)\s*$/.exec(header);
  return match ? match[1]! : null;
}

async function sha256(input: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return new Uint8Array(digest);
}

/** Constant-time comparison of two byte arrays (no early return on a mismatch). */
export function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i]! ^ b[i]!;
  return diff === 0;
}

/**
 * True when `provided` matches the configured key `expected`, compared in
 * constant time. This primitive is strict: with no `expected` it returns false.
 * The public-by-default policy (unset key ⇒ open) lives in canEdit, not here.
 */
export async function isAuthorized(
  provided: string | null,
  expected: string | undefined,
): Promise<boolean> {
  if (!expected || provided === null) return false;
  const [providedHash, expectedHash] = await Promise.all([sha256(provided), sha256(expected)]);
  return constantTimeEqual(providedHash, expectedHash);
}

/**
 * Whether an edit action — listing, search, create, update, delete — is allowed.
 *
 * Public by default: with no key configured (`expected` unset or empty) the pad
 * is open and everyone may edit. Once a key is configured, only a request whose
 * bearer token matches it may edit. Reading a single note by its link is always
 * public and never reaches this check.
 */
export async function canEdit(
  provided: string | null,
  expected: string | undefined,
): Promise<boolean> {
  if (!expected) return true; // no key configured ⇒ public pad
  return isAuthorized(provided, expected);
}
