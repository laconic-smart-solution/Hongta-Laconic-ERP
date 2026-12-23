import { Outlet } from "react-router-dom";

import { FabDock } from "@/components/common/fab-dock";
import { LanguageSwitcher } from "@/components/core/language-switcher";

export function AuthLayout() {
  return (
    <div className="relative flex min-h-svh items-center justify-center bg-gradient-to-br from-auth-from to-auth-to p-5">
      <div className="absolute top-4 right-4 text-primary-foreground">
        <LanguageSwitcher />
      </div>
      <Outlet />
      <FabDock />
    </div>
  );
}
