import { getAccessToken, httpClient, setAccessToken } from "@/app/api/http-client";
import { recordActivity } from "@/features/ops/lib/activity-log";
import { storeSave } from "@/shared/services/store.service";

interface MeDto {
  userId: number;
  email: string;
  displayName: string;
  department?: string;
  extraDepts?: string;
  roleCode?: string;
  positionKey?: string;
  needsProfile?: boolean;
  pendingApproval?: boolean;
  pages?: string[];
  caps?: string[];
}

interface LoginDto {
  token: string;
  user: MeDto;
}

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthError";
  }
}

export interface SessionUser {
  id: string;
  email: string;
  displayName: string;
  department: string;
  roleCode: string;
  mustChangePassword: boolean;
  needsProfile: boolean;
  pendingApproval: boolean;
  pages: string[];
  caps: string[];
}

function toSession(user: MeDto): SessionUser {
  const displayName = user.displayName?.trim() || user.email;
  return {
    id: String(user.userId),
    email: user.email,
    displayName,
    department: user.department ?? "",
    roleCode: user.roleCode ?? "",
    mustChangePassword: false,
    needsProfile: Boolean(user.needsProfile),
    pendingApproval: Boolean(user.pendingApproval),
    pages: user.pages ?? [],
    caps: user.caps ?? [],
  };
}

export async function getSession(): Promise<SessionUser | null> {
  if (!getAccessToken()) return null;
  try {
    const { data } = await httpClient.get<MeDto>("/api/v1/auth/me");
    return data ? toSession(data) : null;
  } catch {
    setAccessToken("");
    return null;
  }
}

export async function login(email: string, password: string): Promise<SessionUser> {
  try {
    const { data } = await httpClient.post<LoginDto>("/api/v1/auth/login", { email, password });
    setAccessToken(data.token);
    const session = toSession(data.user);
    void recordActivity("login", session.email, "เข้าสู่ระบบ · 登录", session);
    return session;
  } catch {
    throw new AuthError("invalid_credentials");
  }
}

export async function register(email: string, password: string): Promise<SessionUser> {
  try {
    const { data } = await httpClient.post<LoginDto>("/api/v1/auth/register", { email, password });
    setAccessToken(data.token);
    const session = toSession(data.user);
    void recordActivity("login", session.email, "เข้าสู่ระบบ · 登录", session);
    return session;
  } catch {
    throw new AuthError("invalid_credentials");
  }
}

export async function logout(): Promise<void> {
  setAccessToken("");
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<SessionUser> {
  if (newPassword.length < 8) throw new AuthError("password_too_short");
  try {
    await httpClient.post("/api/v1/auth/password", { currentPassword, newPassword });
  } catch {
    throw new AuthError("invalid_credentials");
  }
  const session = await getSession();
  if (!session) throw new AuthError("unauthenticated");
  void recordActivity("update", session.email, "🔐 ตั้ง/เปลี่ยนรหัสผ่าน · 设置/修改密码", session);
  return session;
}

export async function saveProfile(input: {
  firstName: string;
  lastName: string;
  nickname: string;
  phone?: string;
  department: string;
  position?: string;
}): Promise<SessionUser> {
  const session = await getSession();
  if (!session) throw new AuthError("unauthenticated");
  const { data } = await httpClient.post<MeDto>("/api/v1/auth/profile", {
    firstName: input.firstName,
    lastName: input.lastName,
    nickname: input.nickname,
    phone: input.phone ?? "",
    department: input.department,
    position: input.position ?? "",
  });
  const next = toSession(data);
  // Mirror profile fields onto the store doc so the Users admin screen sees names / pending.
  try {
    await storeSave("userProfiles", next.id, {
      id: next.id,
      uid: next.id,
      email: next.email,
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      nickname: input.nickname.trim(),
      phone: (input.phone ?? "").trim(),
      department: input.department,
      position: input.position ?? "",
      pendingApproval: next.pendingApproval,
      updatedAt: new Date().toISOString(),
    });
  } catch {
    /* store is best-effort; HT_APP_USER is source of truth for gate */
  }
  return next;
}
