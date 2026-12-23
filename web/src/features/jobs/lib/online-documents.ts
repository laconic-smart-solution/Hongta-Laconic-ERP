/** Port of shared/online-documents.js helpers used by Web. */

export type NumberConfig = { prefix: string; from: string; to: string; last: number };

export function validateNumberConfig(kind: "QT" | "SO", cfg: NumberConfig) {
  if (!cfg || !new RegExp(`^${kind}[0-9]{2,4}$`).test(cfg.prefix || "")) {
    throw new Error("ระบุคำนำหน้าเต็ม เช่น QT69 หรือ SO69 ตาม Express");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cfg.from || "") || !/^\d{4}-\d{2}-\d{2}$/.test(cfg.to || "") || cfg.from > cfg.to) {
    throw new Error("ระบุช่วงวันที่ใช้เลขให้ถูกต้อง");
  }
  if (!Number.isInteger(cfg.last) || cfg.last < 0 || cfg.last >= 99999) {
    throw new Error("เลขล่าสุดต้องเป็นจำนวนเต็ม 0–99998");
  }
  return cfg;
}

export function previewNextNumber(kind: "QT" | "SO", cfg: NumberConfig, today: string) {
  validateNumberConfig(kind, cfg);
  if (today < cfg.from || today > cfg.to) {
    throw new Error("ยังไม่เปิดใช้เลขช่วงนี้ หรือหมดช่วงแล้ว");
  }
  const sequence = cfg.last + 1;
  return { number: cfg.prefix + String(sequence).padStart(5, "0"), sequence };
}
