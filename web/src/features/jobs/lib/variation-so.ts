/** Port of shared/variation-so.js */

export type VariationPdfRow = {
  desc?: string;
  size?: string;
  qty?: string | number;
  unit?: string;
};

export type VariationAddedItem = {
  sourceRow: number;
  desc: string;
  size: string;
  qty: string;
  unit: string;
};

export function selectVariationRows(rows: VariationPdfRow[], selected: number[]): VariationAddedItem[] {
  if (!Array.isArray(rows) || !Array.isArray(selected)) throw new Error("รายการ SO ไม่ถูกต้อง");
  const indices = [...new Set(selected)];
  if (!indices.length) throw new Error("เลือกรายการที่เพิ่มอย่างน้อย 1 รายการ");
  return indices.map((index) => {
    if (!Number.isInteger(index) || index < 0 || index >= rows.length) throw new Error("รายการที่เลือกไม่ถูกต้อง");
    const row = rows[index];
    const desc = String(row?.desc || "").trim();
    if (!desc) throw new Error("รายการที่เลือกไม่มีชื่อสินค้า");
    return {
      sourceRow: index + 1,
      desc,
      size: String(row.size || "").trim(),
      qty: String(row.qty ?? "").trim(),
      unit: String(row.unit || "").trim(),
    };
  });
}
