let timer = 0;

const COLORS: Record<string, string> = { error: "#dc2626", success: "#16a34a" };

/** The old client's `#toast`: one message at a time, bottom right. */
export function oldToast(message: string, kind = "") {
  document.getElementById("old-toast")?.remove();
  const node = document.createElement("div");
  node.id = "old-toast";
  node.setAttribute("role", "status");
  node.textContent = message;
  node.style.cssText = `position:fixed;bottom:24px;right:24px;z-index:100001;background:${COLORS[kind] ?? "#1a1f2c"};color:#fff;padding:12px 18px;border-radius:8px;box-shadow:0 10px 30px rgba(0,0,0,.08),0 4px 10px rgba(0,0,0,.04);font-size:14px;line-height:1.5;`;
  document.body.appendChild(node);
  window.clearTimeout(timer);
  timer = window.setTimeout(() => node.remove(), 2800);
}
