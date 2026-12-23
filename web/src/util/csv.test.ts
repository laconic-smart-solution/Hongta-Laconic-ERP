import { describe, expect, it } from "vitest";

import { JOB_CSV_TEMPLATE, parseCsv } from "./csv";

describe("parseCsv", () => {
  it("reads the job import template", () => {
    expect(parseCsv(JOB_CSV_TEMPLATE)).toEqual([
      {
        qtNo: "QT6901999",
        soNo: "SO6901999",
        customerName: "ตัวอย่าง ลูกค้า",
        owner: "Nack",
        amount: "10000",
        date: "2026-03-01",
        orderType: "SO",
      },
    ]);
  });

  it("fills missing cells with an empty string", () => {
    expect(parseCsv("qtNo,owner\r\nQT1")).toEqual([{ qtNo: "QT1", owner: "" }]);
  });

  it("returns nothing when there are no data rows", () => {
    expect(parseCsv("")).toEqual([]);
    expect(parseCsv("qtNo,owner")).toEqual([]);
  });
});
