'use client';

import * as React from 'react';
import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, ExternalLink, Loader2, MessageSquareText } from 'lucide-react';
import { absoluteSigningUrl, customerName, statusLabel } from '@/lib/test-drive/agreement';
import { fetchStaffImage, licenseImagePath, signatureImagePath, testDriveApi, TestDriveError } from '@/lib/test-drive/api';
import type { TestDriveAgreement } from '@/lib/test-drive/types';
import { useAuth } from '@/providers/AuthProvider';
import { toast } from '@/lib/readable-toast';
import { AddCarSpot } from './AddCarSpot';
import { VehicleOnAgreement } from './VehicleOnAgreement';
import type { Vehicle } from '@/types/inventory';

async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    /* fall through */
  }
  return false;
}

export function StaffAgreementView({
  agreement,
  onChange,
  previewCars,
  previewLicenseUrl,
  previewSignatureUrl,
}: {
  agreement: TestDriveAgreement;
  onChange: (agreement: TestDriveAgreement) => void;
  previewCars?: Array<Pick<Vehicle, 'id' | 'year' | 'make' | 'model' | 'trim' | 'stockNumber' | 'vin'>>;
  previewLicenseUrl?: string | null;
  previewSignatureUrl?: string | null;
}) {
  const { getToken } = useAuth();
  const [copied, setCopied] = React.useState(false);
  const [sending, setSending] = React.useState(false);
  const [licenseUrl, setLicenseUrl] = React.useState<string | null>(previewLicenseUrl ?? null);
  const [signatureUrl, setSignatureUrl] = React.useState<string | null>(previewSignatureUrl ?? null);
  const [origin, setOrigin] = React.useState('');
  React.useEffect(() => {
    setOrigin(window.location.origin);
  }, []);
  const signingUrl = absoluteSigningUrl(agreement, origin);

  React.useEffect(() => {
    if (previewLicenseUrl || previewSignatureUrl) return;
    let cancelled = false;
    const blobs: string[] = [];
    (async () => {
      const token = await getToken();
      if (agreement.license?.attached) {
        const url = agreement.license.url?.startsWith('data:')
          ? agreement.license.url
          : await fetchStaffImage(licenseImagePath(agreement), token);
        if (!cancelled && url) {
          if (url.startsWith('blob:')) blobs.push(url);
          setLicenseUrl(url);
        }
      }
      if (agreement.signature?.signedAt || agreement.status === 'signed') {
        const url = agreement.signature?.url?.startsWith('data:')
          ? agreement.signature.url
          : await fetchStaffImage(signatureImagePath(agreement), token);
        if (!cancelled && url) {
          if (url.startsWith('blob:')) blobs.push(url);
          setSignatureUrl(url);
        }
      }
    })();
    return () => {
      cancelled = true;
      blobs.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [agreement, getToken, previewLicenseUrl, previewSignatureUrl]);

  const copy = async () => {
    const ok = await copyText(signingUrl);
    if (ok) {
      setCopied(true);
      toast.success('Signing link copied');
      window.setTimeout(() => setCopied(false), 2000);
    } else {
      toast.error('Couldn’t copy the link');
    }
  };

  const send = async () => {
    setSending(true);
    try {
      await testDriveApi.sendLink(agreement.id);
      toast.success('Signing link sent');
    } catch (error) {
      toast.error(error instanceof TestDriveError ? error.message : 'Couldn’t text the signing link');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 px-3 py-4 sm:px-6" data-testid="staff-test-drive">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Test drive agreement</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">{customerName(agreement.customer)}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {agreement.customer.phone || 'No phone on file'}
            {agreement.leadId ? (
              <>
                {' · '}
                <Link href={`/crm/leads`} className="underline-offset-2 hover:underline">
                  From the lead
                </Link>
              </>
            ) : null}
          </p>
        </div>
        <span
          className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${
            agreement.status === 'signed'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
          }`}
        >
          {statusLabel(agreement.status)}
        </span>
      </div>

      {agreement.status !== 'signed' && signingUrl && (
        <section className="grid gap-4 rounded-2xl border bg-card p-4 sm:grid-cols-[auto_1fr] sm:items-center" data-testid="signing-link-card">
          <div className="mx-auto rounded-xl bg-white p-2">
            <QRCodeSVG value={signingUrl} size={132} bgColor="#ffffff" fgColor="#18181b" level="M" />
          </div>
          <div className="space-y-3">
            <div>
              <h2 className="text-sm font-semibold">Hand them this device, or send the link</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                The car and customer are already on the agreement. They only attach a license and sign.
              </p>
            </div>
            <p className="break-all rounded-lg bg-muted/50 px-3 py-2 text-xs">{signingUrl}</p>
            <div className="flex flex-wrap gap-2">
              <a
                href={signingUrl}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open signing screen
              </a>
              <button
                type="button"
                onClick={() => void copy()}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold hover:bg-muted"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy link'}
              </button>
              {agreement.customer.phone && !previewCars && (
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => void send()}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold hover:bg-muted disabled:opacity-60"
                >
                  {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <MessageSquareText className="h-3.5 w-3.5" />}
                  Text link
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      <section className="space-y-2">
        <h2 className="text-sm font-semibold">Cars on this agreement</h2>
        {agreement.vehicles.map((vehicle) => (
          <VehicleOnAgreement key={vehicle.id} vehicle={vehicle} />
        ))}
      </section>

      <AddCarSpot agreement={agreement} onChange={onChange} previewCars={previewCars} />

      {(agreement.status === 'signed' || licenseUrl || signatureUrl) && (
        <section className="grid gap-3 sm:grid-cols-2" data-testid="signed-packet">
          <div className="rounded-2xl border bg-card p-3">
            <h2 className="mb-2 text-sm font-semibold">Driver's license</h2>
            {licenseUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={licenseUrl} alt="Driver's license" className="max-h-56 w-full rounded-xl object-contain bg-muted/40" />
            ) : (
              <p className="text-sm text-muted-foreground">License photo will show here after they attach it.</p>
            )}
          </div>
          <div className="rounded-2xl border bg-card p-3">
            <h2 className="mb-2 text-sm font-semibold">Signature</h2>
            {signatureUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={signatureUrl} alt="Customer signature" className="max-h-40 w-full rounded-xl object-contain bg-white" />
            ) : (
              <p className="text-sm text-muted-foreground">Signature will show here after they sign.</p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
