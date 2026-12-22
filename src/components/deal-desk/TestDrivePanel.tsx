'use client';

import * as React from 'react';
import Link from 'next/link';
import { Car, ExternalLink, Loader2 } from 'lucide-react';
import { Button, Card, Kicker } from './ui';
import { customerName, statusLabel, vehicleTitle } from '@/lib/test-drive/agreement';
import { fetchStaffImage, licenseImagePath, signatureImagePath, testDriveApi, TestDriveError } from '@/lib/test-drive/api';
import type { TestDriveAgreement } from '@/lib/test-drive/types';
import { useAuth } from '@/providers/AuthProvider';
import { toast } from '@/lib/deal-desk/hooks';
import type { DealDetail } from '@/lib/deal-desk/types';

export function TestDrivePanel({
  deal,
  previewAgreement,
  previewLicenseUrl,
  previewSignatureUrl,
}: {
  deal: Pick<DealDetail, 'id' | 'customer' | 'vehicle'>;
  previewAgreement?: TestDriveAgreement | null;
  previewLicenseUrl?: string | null;
  previewSignatureUrl?: string | null;
}) {
  const { getToken } = useAuth();
  const [agreement, setAgreement] = React.useState<TestDriveAgreement | null>(previewAgreement ?? null);
  const [loading, setLoading] = React.useState(!previewAgreement);
  const [busy, setBusy] = React.useState<'start' | 'attach' | null>(null);
  const [hidden, setHidden] = React.useState(false);
  const [licenseUrl, setLicenseUrl] = React.useState<string | null>(previewLicenseUrl ?? null);
  const [signatureUrl, setSignatureUrl] = React.useState<string | null>(previewSignatureUrl ?? null);

  React.useEffect(() => {
    if (previewAgreement) return;
    let cancelled = false;
    setLoading(true);
    testDriveApi
      .listForDeal(deal.id)
      .then((list) => {
        if (!cancelled) setAgreement(list[0] ?? null);
      })
      .catch((error) => {
        if (cancelled) return;
        if (error instanceof TestDriveError && error.status === 404) setHidden(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [deal.id, previewAgreement]);

  React.useEffect(() => {
    if (!agreement || previewLicenseUrl || previewSignatureUrl) return;
    let cancelled = false;
    const blobs: string[] = [];
    (async () => {
      const token = await getToken();
      if (agreement.license?.attached) {
        const url = await fetchStaffImage(licenseImagePath(agreement), token);
        if (!cancelled && url) {
          blobs.push(url);
          setLicenseUrl(url);
        }
      }
      if (agreement.status === 'signed') {
        const url = await fetchStaffImage(signatureImagePath(agreement), token);
        if (!cancelled && url) {
          blobs.push(url);
          setSignatureUrl(url);
        }
      }
    })();
    return () => {
      cancelled = true;
      blobs.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [agreement, getToken, previewLicenseUrl, previewSignatureUrl]);

  const start = async () => {
    setBusy('start');
    try {
      const started = await testDriveApi.startFromDeal(deal.id);
      setAgreement(started.agreement);
      toast({ title: started.reused ? 'Test drive already started' : 'Test drive ready', tone: 'success' }, 2500);
    } catch (error) {
      toast({ title: error instanceof Error ? error.message : 'Couldn’t start the test drive', tone: 'error' });
    } finally {
      setBusy(null);
    }
  };

  const attach = async () => {
    if (!agreement) return;
    if (previewAgreement) {
      setAgreement({ ...agreement, attachedToDeal: true });
      toast({ title: 'Test drive attached to this deal', tone: 'success' }, 2500);
      return;
    }
    setBusy('attach');
    try {
      const next = await testDriveApi.attachToDeal(deal.id, agreement.id);
      setAgreement(next);
      toast({ title: 'Agreement and license attached to this deal', tone: 'success' }, 2500);
    } catch (error) {
      toast({ title: error instanceof Error ? error.message : 'Couldn’t attach the test drive', tone: 'error' });
    } finally {
      setBusy(null);
    }
  };

  if (hidden) return null;

  return (
    <Card className="mt-4 p-4 sm:p-5" data-testid="deal-desk-test-drive">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Kicker>Test drive</Kicker>
          <h2 className="mt-1 text-base font-semibold">Agreement and license</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Pulled from the test drive, so the desk does not have to go back to Tap to Sign.
          </p>
        </div>
        {agreement && (
          <span className="inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold">
            {statusLabel(agreement.status)}
          </span>
        )}
      </div>

      {loading ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          Checking for a test drive…
        </p>
      ) : !agreement ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button variant="success" loading={busy === 'start'} icon={<Car className="size-4" />} onClick={() => void start()}>
            Start test drive
          </Button>
          <p className="text-xs text-muted-foreground">Uses this deal’s customer and car.</p>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <p className="text-sm">
            {customerName(agreement.customer)}
            {agreement.vehicles[0] ? ` · ${vehicleTitle(agreement.vehicles[0])}` : ''}
            {agreement.vehicles.length > 1 ? ` · ${agreement.vehicles.length} cars` : ''}
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/crm/test-drives/${agreement.id}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold hover:bg-muted"
            >
              <ExternalLink className="size-3.5" />
              Open agreement
            </Link>
            {agreement.status === 'signed' && !agreement.attachedToDeal && (
              <Button variant="success" size="sm" loading={busy === 'attach'} onClick={() => void attach()}>
                Attach to this deal
              </Button>
            )}
            {agreement.attachedToDeal && (
              <span className="inline-flex h-9 items-center text-xs font-medium text-emerald-700 dark:text-emerald-300">
                Attached to this deal
              </span>
            )}
          </div>
          {agreement.status === 'signed' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border p-3">
                <p className="mb-2 text-xs font-semibold">Driver's license</p>
                {licenseUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={licenseUrl} alt="Driver's license" className="max-h-44 w-full rounded-lg object-contain bg-muted/40" />
                ) : (
                  <p className="text-xs text-muted-foreground">License photo is on the agreement.</p>
                )}
              </div>
              <div className="rounded-xl border p-3">
                <p className="mb-2 text-xs font-semibold">Signed agreement</p>
                {signatureUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={signatureUrl} alt="Customer signature" className="max-h-32 w-full rounded-lg object-contain bg-white" />
                ) : (
                  <p className="text-xs text-muted-foreground">Signed {agreement.signedAt ? new Date(agreement.signedAt).toLocaleString() : ''}</p>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
