import type { Job } from "@/shared/services/job.service";

export function downloadCsv(filename: string, rows: Array<Record<string, string | number>>) {
  const headers = rows[0] ? Object.keys(rows[0]) : ["qtNo", "soNo", "customerName", "owner", "amount", "date", "orderType"];
  const escape = (value: string | number) => `"${String(value).replaceAll('"', '""')}"`;
  const lines = [headers.join(","), ...rows.map((row) => headers.map((key) => escape(row[key] ?? "")).join(","))];
  const blob = new Blob([`\uFEFF${lines.join("\n")}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function jobsToCsvRows(jobs: Job[]) {
  return jobs.map((job) => ({
    qtNo: job.qtNo,
    soNo: job.soNo,
    customerName: job.customerName,
    owner: job.owner,
    stage: job.currentStage,
    amount: job.amount,
    date: job.date,
    year: job.year,
    orderType: job.orderType ?? "",
    closeStatus: job.closeStatus,
  }));
}

export const JOB_CSV_TEMPLATE = "qtNo,soNo,customerName,owner,amount,date,orderType\nQT6901999,SO6901999,ตัวอย่าง ลูกค้า,Nack,10000,2026-03-01,SO\n";

export function parseCsv(text: string): Array<Record<string, string>> {
  const lines = text.trim().split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];
  const headers = lines[0].split(",").map((cell) => cell.trim().replace(/^"|"$/g, ""));
  return lines.slice(1).map((line) => {
    const cols = line.split(",").map((cell) => cell.trim().replace(/^"|"$/g, ""));
    const row: Record<string, string> = {};
    headers.forEach((header, index) => {
      row[header] = cols[index] ?? "";
    });
    return row;
  });
}
