import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/api/http-client", () => ({ httpClient: {} }));

import { jobToForm } from "@/features/jobs/job-form-map";
import { storeProjectToJob } from "@/shared/services/job.service";
import { paidWithWht, readTrackerStatus } from "@/util/tracker-job";

/** A closed job in the shape the old tracker saves. */
const record = {
  docNumber: "SO-TEST",
  value: 1070,
  installDate: "2026-01-10",
  soReleased: true,
  billingAccepted: true,
  stages: {
    AI: { docNumber: "AI-TEST", startDate: "2026-01-05", amount: 107, paidAmount: 107 },
    STEP: { installApproved: true },
    IV: { docNumber: "IV-TEST", startDate: "2026-02-01", completedDate: "2026-02-03", amount: 963 },
    BI: { docNumber: "BI-TEST", completedDate: "2026-02-05", dueDate: "2026-03-05", amount: 963 },
    PAID: {
      docNumber: "RE-TEST",
      startDate: "2026-03-01",
      amount: 963,
      paidAmount: 963,
      paidDate: "2026-03-02",
      payments: [
        { date: "2026-03-01", gross: 500, whtOn: true, wht: 14.02, whtNum: "W1", fee: 5, reNum: "RE-1" },
        { date: "2026-03-02", gross: 463, whtOn: false, wht: 12.98, reNum: "RE-2" },
      ],
    },
  },
};

describe("jobs saved by the old tracker", () => {
  it("fills the document dates and received amounts", () => {
    expect(jobToForm(storeProjectToJob(record, "abc"))).toMatchObject({
      aiDate: "2026-01-05",
      aiPaid: 107,
      ivDate: "2026-02-01",
      biDate: "2026-02-05",
      reDate: "2026-03-01",
      rePaid: 963,
      installDate: "2026-01-10",
    });
  });

  it("reads the statuses and every payment", () => {
    const status = storeProjectToJob(record, "abc").tracker;
    expect(status).toMatchObject({ released: true, accepted: true, installDone: true, biDueDate: "2026-03-05" });
    expect(status?.payments).toEqual([
      { date: "2026-03-01", received: 500, wht3: true, wht: 14.02, fee: 5, reNo: "RE-1", whtNo: "W1" },
      { date: "2026-03-02", received: 463, wht3: false, wht: 0, fee: 0, reNo: "RE-2", whtNo: "" },
    ]);
  });

  it("shows an old single payment as one row", () => {
    const { payments } = readTrackerStatus({
      stages: { PAID: { docNumber: "RE-1", paidAmount: 1070, paidDate: "2026-03-01", whtAmount: 30, whtNumber: "W1", fee: 10 } },
    });
    expect(payments).toEqual([
      { date: "2026-03-01", received: 1070, wht3: true, wht: 30, fee: 10, reNo: "RE-1", whtNo: "W1" },
    ]);
  });

  it.each([{}, { stages: null }, { stages: { PAID: { payments: "bad" }, STEP: null } }])(
    "treats missing or broken data as not done: %j",
    (raw) => {
      expect(readTrackerStatus(raw)).toEqual({
        released: false,
        accepted: false,
        installDone: false,
        installRounds: [],
        biDueDate: "",
        payments: [],
      });
    },
  );
});

describe("paidWithWht", () => {
  it("does not add tax to an amount that is already the full price", () => {
    expect(paidWithWht(1070, 30, 1070)).toBe(1070);
  });

  it("adds tax when the amount was typed after tax", () => {
    expect(paidWithWht(1040, 30, 1070)).toBe(1070);
  });

  it("does not add tax to a part payment", () => {
    expect(paidWithWht(500, 14.02, 1070)).toBe(500);
  });

  it("returns 0 when nothing was received", () => {
    expect(paidWithWht(0, 30, 1070)).toBe(0);
  });
});
