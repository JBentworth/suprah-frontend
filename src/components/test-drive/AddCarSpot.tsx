'use client';

import * as React from 'react';
import { Car, Loader2, Plus, Search } from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { matchesInventorySearch } from '@/lib/inventory-search';
import { canAddVehicle } from '@/lib/test-drive/agreement';
import { testDriveApi, TestDriveError } from '@/lib/test-drive/api';
import type { TestDriveAgreement } from '@/lib/test-drive/types';
import { useAuth } from '@/providers/AuthProvider';
import type { Vehicle } from '@/types/inventory';
import { toast } from '@/lib/readable-toast';

export function AddCarSpot({
  agreement,
  onChange,
  previewCars,
}: {
  agreement: TestDriveAgreement;
  onChange: (agreement: TestDriveAgreement) => void;
  previewCars?: Array<Pick<Vehicle, 'id' | 'year' | 'make' | 'model' | 'trim' | 'stockNumber' | 'vin'>>;
}) {
  const { getToken } = useAuth();
  const [open, setOpen] = React.useState(Boolean(previewCars));
  const [query, setQuery] = React.useState(previewCars ? 'CR-V' : '');
  const [cars, setCars] = React.useState<Vehicle[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [addingId, setAddingId] = React.useState<string | null>(null);

  const already = new Set(agreement.vehicles.map((car) => car.vehicleId || car.stockNumber || car.vin).filter(Boolean));

  React.useEffect(() => {
    if (!open) return;
    if (previewCars) {
      setCars(
        previewCars.map((car) => ({
          id: car.id,
          year: car.year,
          make: car.make,
          model: car.model,
          trim: car.trim,
          stockNumber: car.stockNumber,
          vin: car.vin,
          price: 0,
          mileage: 0,
          image: '',
          location: '',
        })),
      );
      return;
    }
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const token = await getToken();
        const response = await apiClient.get('/api/vehicles', {
          headers: { Authorization: `Bearer ${token}` },
          params: { all: 'true' },
        });
        const data = response.data?.data || response.data;
        if (!cancelled) setCars(Array.isArray(data?.vehicles) ? data.vehicles : []);
      } catch {
        if (!cancelled) toast.error('Couldn’t load inventory. Try again.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, previewCars, getToken]);

  const matches = cars
    .filter((car) => matchesInventorySearch(car, query))
    .filter((car) => !already.has(car.id) && !already.has(car.stockNumber) && !already.has(car.vin))
    .slice(0, 8);

  const add = async (car: Vehicle) => {
    if (previewCars) {
      onChange({
        ...agreement,
        vehicles: [
          ...agreement.vehicles,
          {
            id: `added-${car.id}`,
            vehicleId: car.id,
            year: car.year,
            make: car.make,
            model: car.model,
            trim: car.trim || null,
            stockNumber: car.stockNumber,
            vin: car.vin,
            photoUrl: car.image || null,
            addedAt: new Date().toISOString(),
            addedBy: { name: 'You' },
            source: 'staff',
          },
        ],
      });
      toast.success(`${car.year} ${car.make} ${car.model} added. No new signature needed.`);
      return;
    }
    setAddingId(car.id);
    try {
      const next = await testDriveApi.addVehicle(agreement.id, { vehicleId: car.id });
      onChange(next);
      toast.success('Car added. The customer does not need to sign again.');
    } catch (error) {
      toast.error(error instanceof TestDriveError ? error.message : 'Couldn’t add that car.');
    } finally {
      setAddingId(null);
    }
  };

  if (!canAddVehicle(agreement.status)) return null;

  return (
    <section className="space-y-3 rounded-2xl border bg-card p-4" data-testid="add-car-spot">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Add another car</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Put another car on this same agreement. The customer does not sign again.
          </p>
        </div>
        {!open && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add a car
          </button>
        )}
      </div>
      {open && (
        <div className="space-y-2">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Stock, VIN, year, make, or model"
              className="h-11 w-full rounded-xl border bg-background pl-9 pr-3 text-sm"
            />
          </label>
          {loading ? (
            <p className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading inventory…
            </p>
          ) : matches.length === 0 ? (
            <p className="py-3 text-sm text-muted-foreground">No other cars match that search.</p>
          ) : (
            <ul className="space-y-2">
              {matches.map((car) => (
                <li key={car.id}>
                  <button
                    type="button"
                    disabled={addingId === car.id}
                    onClick={() => void add(car)}
                    className="flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left hover:bg-muted/50 disabled:opacity-60"
                  >
                    <Car className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">
                        {[car.year, car.make, car.model, car.trim].filter(Boolean).join(' ')}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {[car.stockNumber ? `Stock ${car.stockNumber}` : null, car.vin].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    {addingId === car.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
