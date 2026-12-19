"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { VehicleDetailView } from "@/components/inventory/VehicleDetailView";
import { PREVIEW_LEADS, PREVIEW_VEHICLES } from "@/lib/inventory-preview-data";

function PreviewInner() {
  const params = useSearchParams();
  const theme = params.get("theme") === "light" ? "light" : "dark";
  const scene = params.get("scene") || "overview";
  const vehicle = PREVIEW_VEHICLES[0];
  const leads = PREVIEW_LEADS[vehicle.id] || [];
  const getToken = React.useCallback(async () => "preview", []);
  const [mobileInspector, setMobileInspector] = React.useState(true);

  React.useEffect(() => {
    const update = () => setMobileInspector(window.innerWidth < 1024);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  React.useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(theme);
    root.setAttribute("data-theme", theme);
    try {
      localStorage.setItem("theme", theme);
    } catch {
      /* preview only */
    }
  }, [theme]);

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <div className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col border-x border-border/40">
        <div className="flex min-h-12 items-center justify-between border-b border-border/40 px-4 py-2">
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.16em] text-primary/80">Vehicle Inspector</p>
            <p className="text-[11px] text-muted-foreground">Internal preview · sample car only</p>
          </div>
        </div>
        <div className="min-h-0 flex-1">
          <VehicleDetailView
            vehicle={vehicle}
            internal
            previewAdmin
            previewLeads={leads}
            getToken={getToken}
            compactHeader
            mobileInspector={mobileInspector}
            onCreateLoad={() => undefined}
            onQuoteClick={() => undefined}
            staffActions={
              <button type="button" className="min-h-10 rounded-md border border-border/60 px-2 py-2 text-xs font-semibold">
                Change status
              </button>
            }
          />
        </div>
      </div>
      {scene === "leads" ? <LeadsTabOpener /> : null}
    </div>
  );
}

function LeadsTabOpener() {
  React.useEffect(() => {
    const button = [...document.querySelectorAll("button")].find((node) => node.textContent?.trim() === "Leads");
    button?.click();
  }, []);
  return null;
}

export default function VehicleDetailPreviewPage() {
  if (process.env.NODE_ENV === "production") {
    return <p className="p-6 text-sm text-muted-foreground">Preview is available in development only.</p>;
  }
  return (
    <React.Suspense fallback={<p className="p-6 text-sm">Loading preview…</p>}>
      <PreviewInner />
    </React.Suspense>
  );
}
