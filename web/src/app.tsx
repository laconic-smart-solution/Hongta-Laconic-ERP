import { QueryClientProvider } from "@tanstack/react-query";
import { Suspense } from "react";
import { useTranslation } from "react-i18next";

import { queryClient } from "@/app/config/query-client";
import { Toaster } from "@/components/ui/sonner";
import { AppRouter } from "@/routes/app-router";

function BootFallback() {
  const { t } = useTranslation("common");
  return (
    <div className="flex min-h-svh items-center justify-center bg-background text-sm text-muted-foreground">
      {t("loading")}
    </div>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Suspense fallback={<BootFallback />}>
        <AppRouter />
      </Suspense>
      <Toaster
        position="bottom-right"
        offset={{ bottom: 80, right: 20 }}
        toastOptions={{
          classNames: {
            success: "!bg-[#16a34a] !text-white !border-[#16a34a]",
            error: "!bg-[#dc2626] !text-white !border-[#dc2626]",
          },
        }}
      />
    </QueryClientProvider>
  );
}
