import { useState } from "react";

import { OwnerAliasDialog } from "@/features/ops/components/users/owner-alias-dialog";
import { ResignDialog } from "@/features/ops/components/users/resign-dialog";
import { UserPermDialog } from "@/features/ops/components/users/user-perm-dialog";
import { UsersDataTools } from "@/features/ops/components/users/users-data-tools";
import { UsersGateSwitches } from "@/features/ops/components/users/users-gate-switches";
import { UsersLoginStats } from "@/features/ops/components/users/users-login-stats";
import { UsersMobileUsage } from "@/features/ops/components/users/users-mobile-usage";
import { UsersOfficeNetwork } from "@/features/ops/components/users/users-office-network";
import { UsersPasswordBar } from "@/features/ops/components/users/users-password-bar";
import { UsersTableRow } from "@/features/ops/components/users/users-table-row";
import { useUsersActor } from "@/features/ops/lib/use-users-actor";
import { useStaffUsers } from "@/shared/queries/staff-user.query";
import "@/styles/users-screen.css";

type Dialog = { kind: "perms" | "aliases" | "resign"; uid: string } | null;

const COLUMNS = [
  ["อีเมล", "邮箱"],
  ["ชื่อ", "姓名"],
  ["ฝ่าย", "部门"],
  ["ตำแหน่ง", "职位"],
  ["สิทธิ์", "权限"],
  ["เข้าล่าสุด", "最近登录"],
  ["จัดการ", "操作"],
];

/** Same screen as the old client's `tab-users`, which shows Thai and Chinese together in every language. */
export function UsersPage() {
  const usersQ = useStaffUsers();
  const users = usersQ.data ?? [];
  const actor = useUsersActor(users);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<"active" | "resigned">("active");
  const [dialog, setDialog] = useState<Dialog>(null);

  const keyword = query.trim().toLowerCase();
  const rows = users.filter(
    (u) =>
      (tab === "resigned" ? u.resigned : !u.resigned) &&
      (!keyword ||
        [u.email, u.firstName, u.lastName, u.nickname, u.department, u.position].some((v) =>
          String(v || "").toLowerCase().includes(keyword),
        )),
  );
  const resignedCount = users.filter((u) => u.resigned).length;
  const selected = dialog ? users.find((u) => u.uid === dialog.uid) : undefined;
  const closeDialog = () => setDialog(null);

  return (
    <div className="users-screen">
      <div className="page-head">
        <div>
          <div className="breadcrumb">
            <span>หน้าหลัก · 主页</span> › <b>จัดการผู้ใช้ · 用户管理</b>
          </div>
          <h2 className="page-h">
            จัดการผู้ใช้ <span className="zh">用户管理</span>
          </h2>
          <div className="page-h-sub">ดูบัญชีทั้งหมด และตั้งสิทธิ์การเข้าถึงของแต่ละคน · 查看所有账户并设置访问权限</div>
        </div>
      </div>

      {actor.canManage ? (
        <div className="users-admin-panel">
          <UsersDataTools actor={actor} />
          <UsersLoginStats />
          <UsersMobileUsage actor={actor} />
          <UsersOfficeNetwork actor={actor} />
        </div>
      ) : null}

      <div className="sd-filter-bar">
        <input
          className="search-input"
          type="text"
          placeholder="🔍 ค้นหา อีเมล / ชื่อ / ฝ่าย / ตำแหน่ง · 搜索"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      {actor.isSuper ? <UsersPasswordBar actor={actor} /> : null}

      <div className="sd-table-wrap">
        <table className="sd-table">
          <thead>
            <tr>
              <th className="num">#</th>
              {COLUMNS.map(([th, zh]) => (
                <th key={zh}>
                  {th}
                  <br />
                  <small className="zh-inline">{zh}</small>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {actor.canToggleGates ? (
              <tr className="um-plain is-gates">
                <td colSpan={8}>
                  <UsersGateSwitches actor={actor} />
                </td>
              </tr>
            ) : null}
            <tr className="um-plain">
              <td colSpan={8}>
                {(
                  [
                    ["active", "✅ ทำงานอยู่·在职", users.length - resignedCount, "#16a34a"],
                    ["resigned", "🚫 ลาออกแล้ว·已离职", resignedCount, "#b91c1c"],
                  ] as const
                ).map(([key, label, count, color]) => (
                  <button
                    key={key}
                    type="button"
                    className="um-tab"
                    aria-pressed={tab === key}
                    style={tab === key ? { background: color, borderColor: color, color: "#fff" } : undefined}
                    onClick={() => setTab(key)}
                  >
                    {label} ({count})
                  </button>
                ))}
              </td>
            </tr>
            {rows.map((user, index) => (
              <UsersTableRow
                key={user.uid}
                user={user}
                users={users}
                index={index}
                actor={actor}
                onPerms={() => setDialog({ kind: "perms", uid: user.uid })}
                onAliases={() => setDialog({ kind: "aliases", uid: user.uid })}
                onResign={() => setDialog({ kind: "resign", uid: user.uid })}
              />
            ))}
          </tbody>
        </table>
        {usersQ.isLoading ? <div className="sd-empty">กำลังโหลด · 加载中…</div> : null}
        {usersQ.isError ? (
          <div className="sd-empty">
            โหลดข้อมูลไม่สำเร็จ · 加载数据失败: {usersQ.error.message}
          </div>
        ) : null}
        {usersQ.isSuccess && rows.length === 0 ? <div className="sd-empty">ยังไม่มีผู้ใช้ · 暂无用户</div> : null}
      </div>

      {selected && dialog?.kind === "perms" ? <UserPermDialog user={selected} users={users} actor={actor} onClose={closeDialog} /> : null}
      {selected && dialog?.kind === "aliases" ? <OwnerAliasDialog user={selected} users={users} actor={actor} onClose={closeDialog} /> : null}
      {selected && dialog?.kind === "resign" ? <ResignDialog user={selected} users={users} actor={actor} onClose={closeDialog} /> : null}
    </div>
  );
}
