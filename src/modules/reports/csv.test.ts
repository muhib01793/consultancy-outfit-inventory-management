import { describe, expect, it } from "vitest";
import { createCsvStream } from "./csv";

describe("CSV streaming", () => {
  it("streams more than 500 rows without truncation", async () => {
    async function* rows() {
      for (let index = 1; index <= 501; index += 1) yield index;
    }

    const response = new Response(
      createCsvStream(["row"], rows(), (row) => [row]),
    );
    const lines = (await response.text()).trimEnd().split("\r\n");

    expect(lines).toHaveLength(502);
    expect(lines[1]).toBe('"1"');
    expect(lines[501]).toBe('"501"');
  });

  it("escapes formula prefixes and quotes", async () => {
    async function* rows() {
      yield '  ="danger", "quoted"';
    }

    const response = new Response(
      createCsvStream(["value"], rows(), (row) => [row]),
    );

    expect(await response.text()).toBe(
      `"value"\r\n"'  =""danger"", ""quoted"""\r\n`,
    );
  });
});
