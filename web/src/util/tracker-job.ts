export interface TrackerPayment {
  date: string;
  received: number;
  wht3: boolean;
  wht: number;
  fee: number;
  reNo: string;
  whtNo: string;
}

/** Values the old tracker saves on a job that the job form only displays. */
export interface TrackerStatus {
  released: boolean;
  accepted: boolean;
  installDone: boolean;
  installRounds: Record<string, unknown>[];
  biDueDate: string;
  payments: TrackerPayment[];
}

type Stage = Record<string, unknown>;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
const text = (value: unknown) => (value == null ? "" : String(value).trim());
const amount = (value: unknown) => Number(value) || 0;

/** The date the old tracker shows for a document, falling back to the date it was completed. */
export function trackerStageDate(stage: Stage | undefined): string {
  return text(stage?.startDate || stage?.completedDate || stage?.date).slice(0, 10);
}

function readPayments(stage: Stage): TrackerPayment[] {
  if (Array.isArray(stage.payments) && stage.payments.length > 0) {
    return stage.payments.filter(isRecord).map((row) => {
      const wht3 = row.whtOn !== false;
      return {
        date: text(row.date).slice(0, 10),
        received: amount(row.gross),
        wht3,
        wht: wht3 ? amount(row.wht) : 0,
        fee: amount(row.fee),
        reNo: text(row.reNum),
        whtNo: text(row.whtNum),
      };
    });
  }
  if (amount(stage.paidAmount) <= 0 && !text(stage.paidDate)) return [];
  // Older jobs have one payment saved on the stage itself.
  return [
    {
      date: text(stage.paidDate).slice(0, 10),
      received: amount(stage.paidAmount),
      wht3: stage.whtOn === true || amount(stage.whtAmount) > 0,
      wht: amount(stage.whtAmount),
      fee: amount(stage.fee),
      reNo: text(stage.docNumber),
      whtNo: text(stage.whtNumber),
    },
  ];
}

export function readTrackerStatus(raw: Record<string, unknown>): TrackerStatus {
  const stages = isRecord(raw.stages) ? raw.stages : {};
  const stage = (key: string): Stage => (isRecord(stages[key]) ? stages[key] : {});
  return {
    released: Boolean(raw.soReleased),
    accepted: Boolean(raw.billingAccepted),
    installDone: Boolean(stage("STEP").installApproved),
    installRounds: Array.isArray(raw.installRounds) ? raw.installRounds.filter(isRecord) : [],
    biDueDate: text(stage("BI").dueDate).slice(0, 10),
    payments: readPayments(stage("PAID")),
  };
}

/**
 * Amount that counts as paid, same rule as `_gotWithWht` in the old tracker: "received" is normally the full amount
 * before withholding tax. Tax is added only when received + tax matches the amount due, which means the net was typed.
 */
export function paidWithWht(received: number, wht: number, due: number): number {
  if (wht > 0 && received > 0 && due > 0 && Math.abs(received - due) > 0.5) {
    const total = received + wht;
    if (Math.abs(total - due) <= Math.max(1, due * 0.01)) return Math.round(total * 100) / 100;
  }
  return received;
}
