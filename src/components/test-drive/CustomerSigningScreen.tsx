'use client';

import * as React from 'react';
import Image from 'next/image';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { customerCanSign } from '@/lib/test-drive/agreement';
import { signPublicTestDrive, uploadPublicLicense } from '@/lib/test-drive/api';
import type { PublicTestDriveView } from '@/lib/test-drive/types';
import { CustomerSignaturePad } from './CustomerSignaturePad';
import { LicenseCapture } from './LicenseCapture';
import { VehicleOnAgreement } from './VehicleOnAgreement';

export function CustomerSigningScreen({
  token,
  view,
  preview,
  onView,
}: {
  token: string;
  view: PublicTestDriveView;
  preview?: boolean;
  onView: (view: PublicTestDriveView) => void;
}) {
  const [licenseFile, setLicenseFile] = React.useState<File | null>(null);
  const [licensePreview, setLicensePreview] = React.useState<string | null>(null);
  const [signature, setSignature] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    return () => {
      if (licensePreview?.startsWith('blob:')) URL.revokeObjectURL(licensePreview);
    };
  }, [licensePreview]);

  const onFile = (file: File) => {
    if (file.size > 15 * 1024 * 1024) {
      setError('That photo is over 15 MB. Take a closer picture and try again.');
      return;
    }
    setError(null);
    setLicenseFile(file);
    setLicensePreview((prev) => {
      if (prev?.startsWith('blob:')) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
  };

  const submit = async () => {
    if (!customerCanSign(view, Boolean(licenseFile) || view.licenseAttached, Boolean(signature))) return;
    setBusy(true);
    setError(null);
    try {
      if (preview) {
        onView({ ...view, licenseAttached: true, status: 'signed', signedAt: new Date().toISOString() });
        return;
      }
      if (licenseFile) {
        const uploaded = await uploadPublicLicense(token, licenseFile);
        if (uploaded.kind !== 'ready') {
          setError(uploaded.message);
          return;
        }
        onView(uploaded.view);
      }
      const signed = await signPublicTestDrive(token, signature || '');
      if (signed.kind !== 'ready') {
        setError(signed.message);
        return;
      }
      onView(signed.view);
    } finally {
      setBusy(false);
    }
  };

  if (view.status === 'signed') {
    return (
      <div className="space-y-5 py-4 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">You're all set</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Your test drive agreement is signed. You can hand this phone back to your salesperson.
          </p>
        </div>
        <div className="space-y-2 text-left">
          {view.vehicles.map((vehicle) => (
            <VehicleOnAgreement key={vehicle.id} vehicle={vehicle} showAdded={false} />
          ))}
        </div>
      </div>
    );
  }

  const ready = customerCanSign(view, Boolean(licenseFile) || view.licenseAttached, Boolean(signature));

  return (
    <div className="space-y-6 pb-24">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">{view.dealershipName}</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">
          {view.customerFirstName ? `Hi ${view.customerFirstName}` : 'Test drive agreement'}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Review the car, attach your license, and sign. That's all we need.
        </p>
      </div>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold">The car</h2>
        {view.vehicles.map((vehicle) => (
          <VehicleOnAgreement key={vehicle.id} vehicle={vehicle} showAdded={false} />
        ))}
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold">Agreement</h2>
        <div className="max-h-48 overflow-y-auto rounded-2xl border bg-muted/30 p-4 text-sm leading-relaxed whitespace-pre-wrap">
          {view.agreementText}
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold">Driver's license</h2>
        <LicenseCapture
          previewUrl={licensePreview}
          attached={view.licenseAttached}
          busy={busy}
          onFile={onFile}
        />
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold">Signature</h2>
        <CustomerSignaturePad value={signature} onChange={setSignature} />
      </section>

      {error && (
        <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}

      <div className="fixed inset-x-0 bottom-0 border-t bg-background/95 p-4 backdrop-blur sm:static sm:border-0 sm:bg-transparent sm:p-0">
        <button
          type="button"
          disabled={!ready || busy}
          onClick={() => void submit()}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {busy ? 'Saving…' : 'Sign and finish'}
        </button>
      </div>
    </div>
  );
}

export function CustomerSigningShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh overflow-y-auto bg-zinc-100 px-4 py-6 dark:bg-zinc-950 sm:py-10">
      <div className="m-auto w-full max-w-md">
        <header className="mb-4 flex items-center justify-between gap-3 px-1">
          <Image src="/favicon.png" alt="Suprah" width={112} height={56} priority className="h-12 w-24 object-contain invert dark:invert-0" />
        </header>
        <section className="rounded-2xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">{children}</section>
      </div>
    </div>
  );
}
