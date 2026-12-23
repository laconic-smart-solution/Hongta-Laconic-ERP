import { useEffect } from "react";

import { useDeptView } from "@/features/billing/lib/dept-view";
import { renderPetty, stopPetty } from "@/features/petty/legacy/petty-cash.legacy";
import { _viewImg, setPettyContext } from "@/features/petty/legacy/petty-runtime.legacy";
import { useSession } from "@/shared/queries/auth.query";
import { useStaffUsers } from "@/shared/queries/staff-user.query";
import "@/styles/petty-legacy.css";

/**
 * The old client's `tab-petty`, running its own rendering and actions (see features/petty/legacy).
 * Like the old screen it shows Thai and Chinese together in every language.
 */
export function PettyPage() {
  const { data: session } = useSession();
  const usersQ = useStaffUsers();
  const { impDept, impersonating } = useDeptView();
  const users = usersQ.data;

  useEffect(() => {
    if (!session || !users) return;
    const profile = users.find((u) => u.email.toLowerCase() === session.email.toLowerCase());
    setPettyContext({
      user: {
        uid: session.id,
        email: session.email,
        name: session.displayName,
        profile: {
          ...(profile ?? { role: session.roleCode, department: session.department }),
          ...(impDept ? { department: impDept } : {}),
        },
      },
      users,
      impersonating,
    });
    Object.assign(window, { _viewImg });
    renderPetty();
    return () => {
      stopPetty();
      setPettyContext(null);
    };
  }, [session, users, impDept, impersonating]);

  return (
    <div className="pc-screen">
      <div className="page-head">
        <div>
          <div className="breadcrumb">
            <span>หน้าหลัก · 主页</span> › <b>เงินสดย่อย · 备用金</b>
          </div>
          <h2 className="page-h">
            💵 เงินสดย่อย <span className="zh">备用金</span>
          </h2>
        </div>
      </div>
      {usersQ.isError ? <p>โหลดข้อมูลไม่สำเร็จ · 加载数据失败: {usersQ.error.message}</p> : null}
      {usersQ.isLoading ? <p>กำลังโหลด · 加载中…</p> : null}
      <div id="pc-root" className="amt-keep" />
    </div>
  );
}
