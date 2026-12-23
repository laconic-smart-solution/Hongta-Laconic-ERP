export type Doc = Record<string, unknown> & { id?: string };

export const FU_STATUS = [
  "ยังไม่เริ่ม",
  "กำลังดำเนินการ",
  "รอลูกค้า",
  "รอภายใน",
  "ติดขัด",
  "รอดำเนินการ",
  "รอประชุม",
  "หนี้เสีย",
  "เสร็จแล้ว",
] as const;

export const FU_DONE = "เสร็จแล้ว";

export const BILL_ROUTES = [
  { value: "", labelKey: "cust.bill_none" },
  { value: "วางบิลระบบCapex", labelKey: "cust.bill_capex" },
  { value: "ระบบGR+VRM", labelKey: "cust.bill_gr" },
  { value: "ต้องมีเอกสารตอบรับทางเมล", labelKey: "cust.bill_mail" },
  { value: "จ่ายตรงไม่ต้องวางบิล", labelKey: "cust.bill_direct" },
] as const;

export function str(value: unknown) {
  if (value == null) return "";
  return String(value).trim();
}

export function safeDocId(raw: string) {
  return raw.replace(/\//g, "_").replace(/[#\[\]*?]/g, "_").slice(0, 100);
}

export function asBool(value: unknown) {
  return value === true || value === "Y" || value === "true" || value === "ใช่" || value === 1;
}

export function isoDay(value: unknown) {
  const text = str(value);
  if (!text) return "";
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10);
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

export function isoTime(value: unknown) {
  if (!value) return "";
  if (typeof value === "object" && value !== null && "seconds" in value) {
    const seconds = Number((value as { seconds: number }).seconds);
    if (!Number.isNaN(seconds)) return new Date(seconds * 1000).toISOString();
  }
  const text = str(value);
  if (!text) return "";
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) return text;
  return date.toISOString();
}

export function formatWhen(value: unknown) {
  const iso = isoTime(value);
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function contactsOf(doc: Doc): Array<{ name: string; position: string; phone: string; line?: string; note?: string }> {
  const raw = doc.contacts;
  if (Array.isArray(raw)) {
    return raw.map((item) => {
      const row = (item ?? {}) as Record<string, unknown>;
      return {
        name: str(row.name),
        position: str(row.position),
        phone: str(row.phone ?? row.tel),
        line: str(row.line),
        note: str(row.note),
      };
    });
  }
  const name = str(doc.contactName ?? doc.contactPerson ?? doc.contact);
  const phone = str(doc.phone ?? doc.tel);
  if (!name && !phone) return [];
  return [{ name, position: "", phone }];
}

export function mapFollowup(doc: Doc) {
  return {
    source: "store" as const,
    id: str(doc.id),
    no: Number(doc.no) || 0,
    customer: str(doc.customer ?? doc.docNo),
    dept: str(doc.dept),
    owner: str(doc.owner ?? doc.assigneeName),
    matter: str(doc.matter ?? doc.title),
    followDate: isoDay(doc.dateFollow ?? doc.followDate ?? doc.createdAt),
    dueDate: isoDay(doc.dateDue ?? doc.dueDate),
    status: str(doc.status ?? doc.statusCode),
    note: str(doc.note),
    forwardTo: str(doc.forwardTo),
    dateForward: isoDay(doc.dateForward),
  };
}

export function mapCustomer(doc: Doc) {
  const contacts = contactsOf(doc);
  return {
    source: "store" as const,
    id: str(doc.id),
    code: str(doc.customerCode ?? doc.code),
    name: str(doc.customerName ?? doc.name),
    branch: str(doc.branch ?? doc.siteName),
    group: str(doc.group ?? doc.groupName),
    address: str(doc.address),
    phone: str(doc.phone ?? doc.tel),
    email: str(doc.email),
    taxId: str(doc.taxId),
    salesperson: str(doc.salesperson),
    creditTerm: str(doc.creditTerm),
    creditDays: str(doc.creditDays),
    contact: contacts[0]?.name || str(doc.contactName ?? doc.contactPerson),
    contacts,
    notes: str(doc.notes ?? doc.note),
    brands: Array.isArray(doc.brands) ? (doc.brands as unknown[]).map((item) => str(item)).filter(Boolean) : str(doc.brands).split(/[\n,;]+/).map((item) => item.trim()).filter(Boolean),
    billingMethod: str(doc.billingMethod),
    requiresCapex: asBool(doc.requiresCapex ?? doc.capexNeeded),
    requiresGR: asBool(doc.requiresGR),
    requiresMail: asBool(doc.requiresMail),
    requiresPO: asBool(doc.requiresPO ?? doc.requirePO),
    noBilling: asBool(doc.noBilling),
    hasCredit: asBool(doc.hasCredit),
    creditLimit: str(doc.creditLimit),
    requireDeposit: asBool(doc.requireDeposit),
    depositNote: str(doc.depositNote),
    orderNote: str(doc.orderNote),
    deliverySignCount: str(doc.deliverySignCount),
    billDay: str(doc.billDay),
    billDayNote: str(doc.billDayNote),
    billDocUrl: str(doc.billDocUrl),
    extra: [asBool(doc.requiresCapex ?? doc.capexNeeded) ? "Capex" : "", asBool(doc.requiresGR) ? "GR" : "", asBool(doc.requiresMail) ? "Mail" : "", asBool(doc.requiresPO ?? doc.requirePO) ? "PO" : ""].filter(Boolean).join(" · "),
  };
}

export function mapGroup(doc: Doc) {
  const rawCc = doc.billCcEmails;
  const billCcEmails = Array.isArray(rawCc)
    ? rawCc.map((item) => str(item)).filter(Boolean)
    : str(rawCc).split(/[\n,; ]+/).map((item) => item.trim()).filter(Boolean);
  return {
    source: "store" as const,
    id: str(doc.id),
    code: str(doc.groupCode ?? doc.code ?? doc.id),
    name: str(doc.groupName ?? doc.name),
    description: str(doc.description ?? doc.desc),
    notes: str(doc.notes),
    color: str(doc.color) || "#fef3c7",
    requiresCapex: asBool(doc.requiresCapex),
    requiresGR: asBool(doc.requiresGR),
    requiresMail: asBool(doc.requiresMail),
    requiresPO: asBool(doc.requiresPO),
    billCcEmails,
  };
}

export function mapActivity(doc: Doc) {
  return {
    source: "store" as const,
    id: str(doc.id),
    time: formatWhen(doc.createdAt ?? doc.time ?? doc.at),
    iso: isoTime(doc.createdAt ?? doc.time ?? doc.at),
    user: str(doc.actorEmail ?? doc.email ?? doc.user ?? doc.actor),
    nick: str(doc.nickname ?? doc.nick ?? doc.actorName ?? doc.name),
    dept: str(doc.department ?? doc.dept),
    role: str(doc.role ?? doc.position ?? doc.roleCode),
    action: str(doc.actType ?? doc.action ?? doc.type),
    target: str(doc.entityKey ?? doc.target ?? doc.entity),
    detail: str(doc.detail ?? doc.message),
  };
}

export function mapStaffUser(doc: Doc) {
  const first = str(doc.firstName);
  const last = str(doc.lastName);
  const display = str(doc.displayName) || str(doc.nickname) || [first, last].filter(Boolean).join(" ") || str(doc.name);
  const pages = Array.isArray(doc.pages) ? (doc.pages as unknown[]).map((item) => str(item)).filter(Boolean) : [];
  const caps = Array.isArray(doc.caps) ? (doc.caps as unknown[]).map((item) => str(item)).filter(Boolean) : [];
  return {
    source: "store" as const,
    id: str(doc.id ?? doc.uid ?? doc.userId),
    email: str(doc.email),
    name: display,
    nickname: str(doc.nickname),
    dept: str(doc.department ?? doc.dept),
    role: str(doc.role ?? doc.position ?? doc.roleCode),
    pages,
    caps,
    lastLogin: formatWhen(doc.lastLoginAt ?? doc.lastLogin),
    resigned: asBool(doc.resigned),
  };
}

export function mapTicket(doc: Doc) {
  const status = str(doc.status ?? doc.statusCode).toLowerCase() || "open";
  const done = status.includes("done") || status.includes("close") || status.includes("resolved") || status === "เสร็จ";
  return {
    source: "store" as const,
    id: str(doc.id),
    from: str(doc.from ?? doc.reporterEmail ?? doc.reporter),
    topic: str(doc.topic ?? doc.title ?? doc.body),
    body: str(doc.body ?? doc.topic ?? doc.title),
    status: done ? "done" : status === "open" || !status ? "open" : status,
    when: formatWhen(doc.createdAt ?? doc.when),
    kind: str(doc.kind),
    reply: str(doc.reply ?? doc.replyText),
  };
}

export const CUST_TEMPLATE_HEADERS = [
  "รหัสลูกค้า",
  "ชื่อลูกค้า",
  "สาขา",
  "กลุ่ม",
  "ที่อยู่",
  "โทร",
  "ภาษี",
  "พนักงานขาย",
  "เครดิต",
  "ผู้ติดต่อ",
  "ตำแหน่ง",
  "มือถือ",
];

export function downloadTextFile(filename: string, text: string) {
  const blob = new Blob([`\uFEFF${text}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function parseCsvText(text: string): Array<Record<string, string>> {
  const rows: string[][] = [];
  let cell = "";
  let row: string[] = [];
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      cell = "";
      if (row.some((item) => item.trim())) rows.push(row);
      row = [];
    } else if (ch !== "\r") {
      cell += ch;
    }
  }
  row.push(cell);
  if (row.some((item) => item.trim())) rows.push(row);
  if (rows.length < 2) return [];
  const headers = rows[0].map((item) => item.trim());
  return rows.slice(1).map((cols) => {
    const record: Record<string, string> = {};
    headers.forEach((header, index) => {
      record[header] = (cols[index] ?? "").trim();
    });
    return record;
  });
}

export function findCol(row: Record<string, string>, pattern: RegExp) {
  return Object.keys(row).find((key) => pattern.test(key));
}


export type FollowupRow = ReturnType<typeof mapFollowup>;
export type CustomerRow = ReturnType<typeof mapCustomer>;
export type GroupRow = ReturnType<typeof mapGroup>;
export type ActivityRow = ReturnType<typeof mapActivity>;
export type StaffUserRow = ReturnType<typeof mapStaffUser>;
export type TicketRow = ReturnType<typeof mapTicket>;
