import { describe, expect, it } from "vitest";
import { credentialsSchema } from "./schemas";

describe("credentialsSchema", () => {
  it("normalizes the sign-in email", () => {
    expect(credentialsSchema.parse({
      email: "  User@Example.com ",
      password: "example-password",
    }).email).toBe("user@example.com");
  });

  it("rejects malformed email and empty passwords", () => {
    expect(credentialsSchema.safeParse({ email: "not-an-email", password: "x" }).success).toBe(false);
    expect(credentialsSchema.safeParse({ email: "user@example.com", password: "" }).success).toBe(false);
  });
});
