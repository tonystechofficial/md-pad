import { describe, expect, it } from "vitest";
import { bearerToken, canEdit, constantTimeEqual, isAuthorized } from "../src/auth";

describe("bearerToken", () => {
  it("extracts the token from a Bearer header", () => {
    expect(bearerToken("Bearer abc123")).toBe("abc123");
  });

  it("is null for a missing or malformed header", () => {
    expect(bearerToken(null)).toBeNull();
    expect(bearerToken("")).toBeNull();
    expect(bearerToken("abc123")).toBeNull();
    expect(bearerToken("Basic abc123")).toBeNull();
    expect(bearerToken("Bearer")).toBeNull();
    expect(bearerToken("Bearer ")).toBeNull();
  });

  it("trims surrounding whitespace around the scheme and token", () => {
    expect(bearerToken("  Bearer   abc123  ")).toBe("abc123");
  });
});

describe("constantTimeEqual", () => {
  it("is true for identical byte arrays", () => {
    expect(constantTimeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 3]))).toBe(true);
  });

  it("is false when any byte differs", () => {
    expect(constantTimeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 4]))).toBe(false);
  });

  it("is false for arrays of different length", () => {
    expect(constantTimeEqual(new Uint8Array([1, 2]), new Uint8Array([1, 2, 3]))).toBe(false);
  });
});

describe("isAuthorized", () => {
  const secret = "s3cret-edit-token";

  it("accepts the exact token", async () => {
    expect(await isAuthorized(secret, secret)).toBe(true);
  });

  it("rejects a wrong token", async () => {
    expect(await isAuthorized("wrong", secret)).toBe(false);
  });

  it("rejects a token that is only a prefix of the secret", async () => {
    expect(await isAuthorized("s3cret", secret)).toBe(false);
  });

  it("rejects a missing token", async () => {
    expect(await isAuthorized(null, secret)).toBe(false);
  });

  it("fails closed when no secret is configured", async () => {
    expect(await isAuthorized("anything", undefined)).toBe(false);
    expect(await isAuthorized("anything", "")).toBe(false);
    // even a client that sends the empty string must not slip through
    expect(await isAuthorized("", "")).toBe(false);
    expect(await isAuthorized(null, undefined)).toBe(false);
  });
});

describe("canEdit", () => {
  const secret = "s3cret-edit-token";

  it("is public when no secret is configured — anyone may edit", async () => {
    expect(await canEdit(null, undefined)).toBe(true);
    expect(await canEdit("anything", undefined)).toBe(true);
    expect(await canEdit(null, "")).toBe(true);
    expect(await canEdit("anything", "")).toBe(true);
  });

  it("requires the exact key once a secret is configured", async () => {
    expect(await canEdit(secret, secret)).toBe(true);
  });

  it("rejects a wrong or missing key when a secret is configured", async () => {
    expect(await canEdit("wrong", secret)).toBe(false);
    expect(await canEdit(null, secret)).toBe(false);
    expect(await canEdit("s3cret", secret)).toBe(false);
  });
});
