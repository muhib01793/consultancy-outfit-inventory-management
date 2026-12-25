import { describe, expect, it } from "vitest";
import { uuidSchema } from "./uuid";

describe("UUID path schema", () => {
  it("accepts valid UUIDs and rejects malformed values", () => {
    expect(uuidSchema.safeParse("11111111-1111-4111-8111-111111111111").success).toBe(true);
    expect(uuidSchema.safeParse("not-a-uuid").success).toBe(false);
  });
});
