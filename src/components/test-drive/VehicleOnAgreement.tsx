'use client';

import { Car } from 'lucide-react';
import { formatAddedAt, vehicleTitle } from '@/lib/test-drive/agreement';
import type { TestDriveVehicle } from '@/lib/test-drive/types';
import { resolveImageUrl } from '@/lib/utils';

export function VehicleOnAgreement({
  vehicle,
  showAdded = true,
}: {
  vehicle: TestDriveVehicle;
  showAdded?: boolean;
}) {
  const photo = resolveImageUrl(vehicle.photoUrl);
  const added = showAdded ? formatAddedAt(vehicle.addedAt) : '';
  const source =
    vehicle.source === 'lead' ? 'Car they came in on' : vehicle.source === 'deal' ? 'Car on the deal' : 'Added later';

  return (
    <div className="flex gap-3 rounded-2xl border bg-card p-3">
      <div className="grid h-16 w-20 shrink-0 place-items-center overflow-hidden rounded-xl bg-muted">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" className="h-full w-full object-cover" />
        ) : (
          <Car className="h-6 w-6 text-muted-foreground" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{vehicleTitle(vehicle)}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {[vehicle.stockNumber ? `Stock ${vehicle.stockNumber}` : null, vehicle.vin ? `VIN ${vehicle.vin}` : null]
            .filter(Boolean)
            .join(' · ') || 'Inventory car'}
        </p>
        {showAdded && (
          <p className="mt-1 text-[11px] text-muted-foreground">
            {source}
            {added ? ` · Added ${added}` : ''}
          </p>
        )}
      </div>
    </div>
  );
}
