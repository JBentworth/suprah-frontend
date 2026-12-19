import { notFound } from "next/navigation";
import * as React from "react";
import { VehicleDetailPreviewClient } from "./preview-client";

export default function VehicleDetailPreviewPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <React.Suspense fallback={<p className="p-6 text-sm">Loading preview…</p>}>
      <VehicleDetailPreviewClient />
    </React.Suspense>
  );
}
