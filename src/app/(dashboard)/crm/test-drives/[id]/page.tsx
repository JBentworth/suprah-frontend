"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { StaffAgreementView } from "@/components/test-drive/StaffAgreementView";
import { testDriveApi, TestDriveError } from "@/lib/test-drive/api";
import type { TestDriveAgreement } from "@/lib/test-drive/types";

export default function StaffTestDrivePage() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const [agreement, setAgreement] = React.useState<TestDriveAgreement | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!id) return;
    let cancelled = false;
    testDriveApi
      .get(id)
      .then((next) => {
        if (!cancelled) setAgreement(next);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof TestDriveError ? err.message : "Couldn’t load this test drive.");
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (error) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="text-xl font-semibold">Couldn’t open this test drive</h1>
        <p className="mt-2 text-sm text-muted-foreground">{error}</p>
      </div>
    );
  }

  if (!agreement) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading test drive…
      </div>
    );
  }

  return <StaffAgreementView agreement={agreement} onChange={setAgreement} />;
}
