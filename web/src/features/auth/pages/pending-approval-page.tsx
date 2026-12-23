import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

import { useLogout, useSession } from "@/shared/queries/auth.query";

/**
 * Full-screen gate matching old Firebase `_blockPending()`:
 * white overlay, hourglass, Jessie copy, then force sign-out + re-login button.
 */
export function PendingApprovalPage() {
  const navigate = useNavigate();
  const { data: session, isLoading } = useSession();
  const logout = useLogout();

  useEffect(() => {
    if (isLoading) return;
    if (session) {
      logout.mutate(undefined);
    }
  }, [isLoading, session, logout]);

  function relogin() {
    logout.mutate(undefined, { onSettled: () => navigate("/login", { replace: true }) });
  }

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 99999,
        background: "#fff",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        padding: 30,
        fontFamily: "Tahoma, 'Microsoft Sans Serif', sans-serif",
      }}
    >
      <div style={{ fontSize: 54, lineHeight: 1 }}>⏳</div>
      <h2 style={{ color: "#b45309", margin: "8px 0", fontSize: 28, fontWeight: 700 }}>
        บัญชีรอผู้ดูแลอนุมัติ
      </h2>
      <div style={{ fontSize: 16, color: "#334155", fontWeight: 700 }}>账号等待管理员批准</div>
      <div
        style={{
          fontSize: 13,
          color: "#64748b",
          marginTop: 8,
          maxWidth: 360,
          lineHeight: 1.65,
        }}
      >
        ลงทะเบียนสำเร็จแล้ว แต่ต้องรอผู้ดูแล (คุณเจสซี่) อนุมัติก่อนจึงจะเข้าใช้งานได้ — แจ้งหัวหน้างานของคุณให้ติดต่อผู้ดูแลได้เลย
        · 注册成功，但需等管理员批准后才能使用 — 请让你的主管联系管理员
      </div>
      <button
        type="button"
        onClick={relogin}
        style={{
          marginTop: 16,
          fontSize: 14,
          fontWeight: 800,
          background: "#2563eb",
          color: "#fff",
          border: "none",
          borderRadius: 10,
          padding: "11px 24px",
          cursor: "pointer",
          boxShadow: "0 2px 6px rgba(37,99,235,.3)",
        }}
      >
        🔄 เข้าสู่ระบบด้วยบัญชีอื่น · 用其他账号登录
      </button>
    </div>
  );
}
