import { Component, type ErrorInfo, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";

interface BoundaryProps {
  children: ReactNode;
  resetKey: string;
}

interface BoundaryState {
  error: Error | null;
}

/** Keeps the app chrome up if a page throws. Resets when the route changes. */
class PageErrorBoundaryInner extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("page error", error, info.componentStack);
  }

  componentDidUpdate(prevProps: BoundaryProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null });
    }
  }

  render() {
    if (this.state.error) {
      return <PageErrorFallback error={this.state.error} onRetry={() => this.setState({ error: null })} />;
    }
    return this.props.children;
  }
}

function PageErrorFallback({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const { t } = useTranslation("common");
  return (
    <div className="rounded-[12px] border border-destructive/30 bg-destructive/5 px-5 py-8 text-center">
      <p className="text-[15px] font-semibold text-destructive">{t("error")}</p>
      <p className="mt-1 text-[13px] text-muted-foreground">{t("error_reload")}</p>
      {error.message ? <p className="mt-2 font-mono text-[12px] text-muted-foreground">{error.message}</p> : null}
      <button type="button" className="mt-4 rounded-lg border border-border bg-card px-3.5 py-1.5 text-[13px] font-semibold" onClick={onRetry}>
        {t("retry")}
      </button>
    </div>
  );
}

export function PageErrorBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return (
    <PageErrorBoundaryInner resetKey={pathname}>
      {children}
    </PageErrorBoundaryInner>
  );
}
