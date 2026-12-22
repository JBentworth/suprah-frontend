'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Car, Loader2 } from 'lucide-react';
import { toast } from '@/lib/readable-toast';
import { testDriveApi, TestDriveError } from '@/lib/test-drive/api';

/**
 * One click starts the test drive from this lead. The server attaches the
 * customer and the car they came in on. Staff land on the agreement page
 * with the signing link ready.
 */
export function StartTestDriveButton({ leadId }: { leadId: string }) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);

  const start = async () => {
    if (busy) return;
    const id = leadId.trim();
    if (!id || id === 'undefined' || id === '[object Object]') {
      toast.error("This lead doesn't have an id, so a test drive can't be started.");
      return;
    }
    setBusy(true);
    try {
      const started = await testDriveApi.startFromLead(id);
      if (started.reused) toast.info('This lead already has a test drive agreement');
      else toast.success('Test drive ready. Hand them the signing screen.');
      router.push(`/crm/test-drives/${started.agreement.id}`);
    } catch (error) {
      const missingRoute = error instanceof TestDriveError && error.status === 404 && /request failed \(404\)|not found/i.test(error.message);
      toast.error(
        missingRoute
          ? "Test drive agreements aren't on the server yet."
          : error instanceof Error && error.message
            ? error.message
            : "Couldn't start the test drive. Try again.",
      );
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void start()}
      disabled={busy}
      aria-busy={busy}
      className="mt-2 flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-600/40 bg-emerald-600/10 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-600/15 disabled:cursor-wait disabled:opacity-70 max-lg:h-11 dark:text-emerald-300"
      data-testid="start-test-drive-button"
    >
      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Car className="h-3.5 w-3.5" />}
      {busy ? 'Starting test drive…' : 'Test drive'}
    </button>
  );
}
