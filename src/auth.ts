// Pure edit-key logic: no database, no network. Tested in test/auth.test.ts.
//
// Reads are public (a note is reached by its own unguessable link); listing,
// search, create, update and delete require the edit key. The key is the
// EDIT_TOKEN secret, sent by the client as `Authorization: Bearer <token>`.
//
// We follow Cloudflare's "protect against timing attacks" guidance — hash both
// sides first so the comparison is over a fixed 32-byte length — but compare the
// digests with a portable constant-time loop instead of the non-standard
// crypto.subtle.timingSafeEqual, so the exact same code runs under Node (vitest)
// and under workerd. Comparing digests means neither the token's length nor the
// length of its matching prefix leaks through timing.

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
 * True when `provided` matches the configured secret `expected`.
 *
 * Fails closed: when no secret is configured (EDIT_TOKEN unset or empty), nothing
 * is authorized, so the pad stays read-only until a secret is set — a forgotten
 * secret never means "open to everyone". The match itself is constant-time.
 */
export async function isAuthorized(
  provided: string | null,
  expected: string | undefined,
): Promise<boolean> {
  if (!expected || provided === null) return false;
  const [providedHash, expectedHash] = await Promise.all([sha256(provided), sha256(expected)]);
  return constantTimeEqual(providedHash, expectedHash);
}
