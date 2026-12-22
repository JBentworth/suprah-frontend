"use client";

/**
 * Mocked screens for review when the backend is not available.
 * Not linked from the app. Same components as the live staff, customer, and Deal Desk views.
 */
import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Car } from "lucide-react";
import { StaffAgreementView } from "@/components/test-drive/StaffAgreementView";
import { CustomerSigningScreen, CustomerSigningShell } from "@/components/test-drive/CustomerSigningScreen";
import { TestDrivePanel } from "@/components/deal-desk/TestDrivePanel";
import {
  PREVIEW_AGREEMENT,
  PREVIEW_INVENTORY,
  PREVIEW_LICENSE_URL,
  PREVIEW_PUBLIC_VIEW,
  PREVIEW_SIGNATURE_URL,
  PREVIEW_SIGNED_AGREEMENT,
} from "@/lib/test-drive/preview-data";
import type { PublicTestDriveView, TestDriveAgreement } from "@/lib/test-drive/types";

function PreviewInner() {
  const params = useSearchParams();
  const scene = params.get("scene") || "staff";
  const [agreement, setAgreement] = React.useState<TestDriveAgreement>(
    scene === "cars" || scene === "desk" ? PREVIEW_SIGNED_AGREEMENT : PREVIEW_AGREEMENT,
  );
  const [view, setView] = React.useState<PublicTestDriveView>(PREVIEW_PUBLIC_VIEW);

  if (scene === "sign") {
    return (
      <CustomerSigningShell>
        <CustomerSigningScreen token="preview-token" view={view} preview onView={setView} />
      </CustomerSigningShell>
    );
  }

  if (scene === "desk") {
    return (
      <div className="min-h-dvh bg-background px-3 py-6 sm:px-6">
        <div className="mx-auto max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Deal Desk</p>
          <h1 className="mt-1 text-2xl font-semibold">Deal #1842 · Maria Santos</h1>
          <p className="mt-1 text-sm text-muted-foreground">2022 Toyota RAV4 XLE · Stock A22148</p>
          <TestDrivePanel
            deal={{
              id: "deal-preview-1",
              customer: { firstName: "Maria", lastName: "Santos", leadId: "lead-preview-1" },
              vehicle: { year: 2022, make: "Toyota", model: "RAV4", stockNumber: "A22148" },
            }}
            previewAgreement={agreement}
            previewLicenseUrl={PREVIEW_LICENSE_URL}
            previewSignatureUrl={PREVIEW_SIGNATURE_URL}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-background">
      {scene === "staff" && (
        <div className="border-b bg-card px-4 py-4" data-testid="staff-start-preview">
          <div className="mx-auto flex max-w-3xl items-start gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-600/10 text-emerald-700">
              <Car className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">Maria Santos</p>
              <p className="text-xs text-muted-foreground">Came in on 2022 Toyota RAV4 XLE · Stock A22148</p>
              <p className="mt-2 text-xs text-muted-foreground">
                Test drive starts from the lead with the customer and this car already attached.
              </p>
              <button
                type="button"
                onClick={() => document.querySelector('[data-testid="staff-test-drive"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                className="mt-2 flex h-9 w-full max-w-xs items-center justify-center gap-1.5 rounded-lg border border-emerald-600/40 bg-emerald-600/10 text-xs font-semibold text-emerald-800 dark:text-emerald-300"
              >
                <Car className="h-3.5 w-3.5" />
                Test drive
              </button>
            </div>
          </div>
        </div>
      )}
      <StaffAgreementView
        agreement={agreement}
        onChange={setAgreement}
        previewCars={PREVIEW_INVENTORY}
        previewLicenseUrl={agreement.status === "signed" ? PREVIEW_LICENSE_URL : null}
        previewSignatureUrl={agreement.status === "signed" ? PREVIEW_SIGNATURE_URL : null}
      />
    </div>
  );
}

export default function TestDrivePreviewPage() {
  return (
    <React.Suspense fallback={null}>
      <PreviewInner />
    </React.Suspense>
  );
}
