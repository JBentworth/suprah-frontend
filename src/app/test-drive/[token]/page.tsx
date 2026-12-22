"use client";

/**
 * Public test drive signing. Opened by link on a phone or tablet.
 * The customer sees the agreement and the car, attaches a license, and signs.
 */
import * as React from "react";
import { useParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { CustomerSigningScreen, CustomerSigningShell } from "@/components/test-drive/CustomerSigningScreen";
import { loadPublicTestDrive } from "@/lib/test-drive/api";
import type { PublicTestDriveResult, PublicTestDriveView } from "@/lib/test-drive/types";

type Screen = { kind: "loading" } | PublicTestDriveResult;

function tokenFrom(params: { token?: string | string[] } | null): string {
  const value = params?.token;
  return Array.isArray(value) ? value[0] || "" : value || "";
}

export default function CustomerTestDrivePage() {
  const params = useParams<{ token: string }>();
  const token = tokenFrom(params);
  const [screen, setScreen] = React.useState<Screen>({ kind: "loading" });
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    setScreen({ kind: "loading" });
    loadPublicTestDrive(token).then((result) => {
      if (!cancelled) setScreen(result);
    });
    return () => {
      cancelled = true;
    };
  }, [token, attempt]);

  const onView = (view: PublicTestDriveView) => setScreen({ kind: "ready", view });

  return (
    <CustomerSigningShell>
      {screen.kind === "loading" && (
        <div role="status" className="flex flex-col items-center gap-3 py-12 text-sm text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
          Loading your agreement…
        </div>
      )}
      {screen.kind === "expired" && (
        <div className="space-y-3 py-6 text-center">
          <h1 className="text-xl font-semibold tracking-tight">{screen.message}</h1>
        </div>
      )}
      {screen.kind === "unavailable" && (
        <div className="space-y-4 py-4 text-center">
          <h1 className="text-xl font-semibold tracking-tight">We couldn’t open this page</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">{screen.message}</p>
          <button
            type="button"
            onClick={() => setAttempt((n) => n + 1)}
            className="inline-flex h-12 w-full items-center justify-center rounded-xl border bg-background px-4 text-sm font-semibold hover:bg-muted"
          >
            Try again
          </button>
        </div>
      )}
      {screen.kind === "ready" && <CustomerSigningScreen token={token} view={screen.view} onView={onView} />}
    </CustomerSigningShell>
  );
}
