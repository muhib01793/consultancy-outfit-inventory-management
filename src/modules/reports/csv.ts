export type CsvValue = string | number | null | undefined;

function csvCell(value: CsvValue) {
  const text = value === null || value === undefined ? "" : String(value);
  const safe = /^[\s]*[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function createCsvStream<T>(
  headings: string[],
  rows: AsyncIterable<T>,
  valuesForRow: (row: T) => CsvValue[],
) {
  const encoder = new TextEncoder();
  const iterator = rows[Symbol.asyncIterator]();
  let headingsSent = false;

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (!headingsSent) {
        controller.enqueue(encoder.encode(`${headings.map(csvCell).join(",")}\r\n`));
        headingsSent = true;
        return;
      }

      try {
        const next = await iterator.next();
        if (next.done) {
          controller.close();
          return;
        }
        controller.enqueue(
          encoder.encode(`${valuesForRow(next.value).map(csvCell).join(",")}\r\n`),
        );
      } catch (error) {
        console.error("CSV stream failed:", {
          errorName: error instanceof Error ? error.name : "UnknownError",
        });
        controller.error(error);
      }
    },
    async cancel() {
      await iterator.return?.();
    },
  });
}
