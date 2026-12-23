import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getFileBlob, uploadFile } from "@/shared/services/file.service";

import { billDocPreviewType, openBillDoc, resolveBillDoc, uploadBillDoc } from "./bill-doc";

vi.mock("@/shared/services/file.service", () => ({ uploadFile: vi.fn(), getFileBlob: vi.fn() }));

const pdf = new File(["%PDF-1.4"], "billing.pdf", { type: "application/pdf" });

describe("uploadBillDoc", () => {
  beforeEach(() => {
    vi.mocked(uploadFile).mockReset();
  });

  it("sends the file to the server and returns the path to save", async () => {
    vi.mocked(uploadFile).mockResolvedValue({ relativePath: "hongta/dev/po/billing.pdf" });

    await expect(uploadBillDoc(pdf)).resolves.toBe("hongta/dev/po/billing.pdf");
    expect(uploadFile).toHaveBeenCalledWith(pdf, "po");
  });

  it("fails when the server rejects the file", async () => {
    vi.mocked(uploadFile).mockRejectedValue(new Error("too large"));

    await expect(uploadBillDoc(pdf)).rejects.toThrow("too large");
  });
});

describe("resolveBillDoc", () => {
  it("recognizes a file stored on the server", () => {
    expect(resolveBillDoc("hongta/dev/po/billing.pdf")).toEqual({
      kind: "stored",
      relativePath: "hongta/dev/po/billing.pdf",
    });
  });

  it("keeps web links, including old Google Drive files", () => {
    const url = "https://drive.google.com/file/d/abc/view";
    expect(resolveBillDoc(` ${url} `)).toEqual({ kind: "link", url });
  });

  it.each(["", "   ", "blob:http://localhost:5173/1234", "javascript:alert(1)", "data:text/html,<script></script>", "/etc/passwd"])(
    "refuses %j",
    (value) => {
      expect(resolveBillDoc(value)).toBeNull();
    },
  );
});

describe("billDocPreviewType", () => {
  it("opens PDFs and images in the browser, and nothing else", () => {
    expect(billDocPreviewType("po/a.PDF")).toBe("application/pdf");
    expect(billDocPreviewType("po/a.jpg")).toBe("image/jpeg");
    expect(billDocPreviewType("po/a.html")).toBeUndefined();
    expect(billDocPreviewType("po/a.svg")).toBeUndefined();
    expect(billDocPreviewType("po/no-extension")).toBeUndefined();
  });
});

describe("openBillDoc", () => {
  const tab = { opener: {} as unknown, location: { href: "" }, close: vi.fn() };
  const open = vi.fn(() => tab);

  beforeEach(() => {
    vi.stubGlobal("window", { open, setTimeout: vi.fn() });
    tab.location.href = "";
    open.mockClear();
    tab.close.mockClear();
    vi.mocked(getFileBlob).mockReset();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("loads a stored PDF through the API and shows it in a new tab", async () => {
    vi.mocked(getFileBlob).mockResolvedValue(new Blob(["%PDF-1.4"]));

    await openBillDoc("hongta/dev/po/billing.pdf");

    expect(getFileBlob).toHaveBeenCalledWith("hongta/dev/po/billing.pdf");
    expect(tab.location.href).toMatch(/^blob:/);
    expect(tab.opener).toBeNull();
  });

  it("closes the empty tab when the file cannot be loaded", async () => {
    vi.mocked(getFileBlob).mockRejectedValue(new Error("not found"));

    await expect(openBillDoc("hongta/dev/po/missing.pdf")).rejects.toThrow("not found");
    expect(tab.close).toHaveBeenCalled();
  });

  it("does not open unsafe or expired values", async () => {
    await expect(openBillDoc("javascript:alert(1)")).rejects.toThrow();
    await expect(openBillDoc("blob:http://localhost/1")).rejects.toThrow();
    expect(open).not.toHaveBeenCalled();
  });
});
