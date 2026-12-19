"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  Check,
  Copy,
  Handshake,
  Hash,
  Loader2,
  MapPin,
  MessageSquare,
  TruckIcon,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "@/lib/readable-toast";
import { fetchVehicleLeads } from "@/lib/inventory-leads";
import type { VehicleLead } from "@/lib/inventory-lead-match";
import {
  daysOnLotOf,
  formatLeadAge,
  formatMoney,
  isHotLead,
  leadCountOf,
  locationLabel,
} from "@/lib/inventory-workbench";
import { leadAgeLabel, sortVehicleLeadsNewestFirst } from "@/lib/inventory-vehicle-detail";
import type { Vehicle } from "@/types/inventory";

export function InternalFacts({
  vehicle,
  showCost,
}: {
  vehicle: Vehicle;
  showCost: boolean;
}) {
  const [copied, setCopied] = React.useState(false);
  const days = daysOnLotOf(vehicle);
  const extras = vehicle as Vehicle & {
    source?: string;
    acquisitionSource?: string;
    acquiredFrom?: string;
  };
  const source = extras.source || extras.acquisitionSource || extras.acquiredFrom;

  const copyVin = async () => {
    if (!vehicle.vin) return;
    await navigator.clipboard.writeText(vehicle.vin);
    setCopied(true);
    toast.success("VIN copied");
    window.setTimeout(() => setCopied(false), 1600);
  };

  const facts = [
    { label: "Days in stock", value: `${days}d` },
    { label: "Status", value: vehicle.status || "—" },
    { label: "Lot", value: locationLabel(vehicle.location) },
    { label: "Stock #", value: vehicle.stockNumber || "—" },
    vehicle.currentStep ? { label: "Recon", value: vehicle.currentStep } : null,
    vehicle.reconStartDate
      ? { label: "Recon start", value: new Date(vehicle.reconStartDate).toLocaleDateString("en-US", { timeZone: "America/Denver" }) }
      : null,
    source ? { label: "Source", value: source } : null,
    showCost && vehicle.cost ? { label: "Cost", value: formatMoney(vehicle.cost) } : null,
    showCost && vehicle.cost && vehicle.price
      ? { label: "Margin", value: formatMoney(vehicle.price - vehicle.cost) }
      : null,
  ].filter((fact): fact is { label: string; value: string } => Boolean(fact));

  return (
    <div className="border-b bg-background px-3 py-3 sm:px-5">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {facts.map((fact) => (
          <div key={fact.label} className="min-w-0 rounded-xl border border-border/50 bg-muted/20 px-2.5 py-2 dark:bg-zinc-900/40">
            <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground/70">{fact.label}</p>
            <p className="mt-0.5 break-words text-xs font-semibold text-foreground [overflow-wrap:anywhere]">{fact.value}</p>
          </div>
        ))}
      </div>
      <div className="mt-2 flex min-w-0 items-center gap-2 rounded-xl border border-border/50 bg-muted/20 px-2.5 py-2 dark:bg-zinc-900/40">
        <Hash className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground/70">VIN</p>
          <p className="break-all font-mono text-xs font-semibold text-foreground">{vehicle.vin || "—"}</p>
        </div>
        <Button type="button" variant="ghost" className="h-10 shrink-0 px-2" onClick={() => void copyVin()} aria-label="Copy VIN">
          {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
        </Button>
      </div>
    </div>
  );
}

export function InternalLeadBadge({
  count,
  newestLeadAt,
}: {
  count: number;
  newestLeadAt?: string | null;
}) {
  const [hot, setHot] = React.useState(false);
  React.useEffect(() => {
    setHot(count > 0 && isHotLead(newestLeadAt));
  }, [count, newestLeadAt]);
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded-full border px-2 text-[11px] font-black",
        hot
          ? "border-primary/40 bg-primary text-primary-foreground"
          : count < 1
            ? "border-border bg-muted text-muted-foreground"
            : "border-border bg-foreground/5 text-foreground",
      )}
    >
      <User className="size-3" />
      {count} {count === 1 ? "lead" : "leads"}
    </span>
  );
}

export function InternalActions({
  vehicle,
  leadCount,
  newestLeadAt,
  staffActions,
  onStartDeal,
  onTransfer,
  onShare,
  onLeads,
  onCreateLoad,
  onQuoteClick,
  onDirections,
}: {
  vehicle: Vehicle;
  leadCount: number;
  newestLeadAt?: string | null;
  staffActions?: React.ReactNode;
  onStartDeal?: (vehicle: Vehicle) => void;
  onTransfer?: (vehicle: Vehicle) => void;
  onShare?: (vehicle: Vehicle) => void;
  onLeads?: (vehicle: Vehicle) => void;
  onCreateLoad?: (vehicle: Vehicle) => void;
  onQuoteClick?: () => void;
  onDirections: () => void;
}) {
  const primary = "h-10 min-h-10 min-w-0 flex-1 shrink gap-1 px-1.5 text-[11px] max-[379px]:px-0";
  const label = "max-[379px]:sr-only";
  return (
    <section className="border-b border-border/50 bg-background px-3 py-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-[11px] font-black uppercase tracking-[0.16em] text-muted-foreground/70">Work this car</p>
        <InternalLeadBadge count={leadCount} newestLeadAt={newestLeadAt} />
      </div>
      <div className="flex w-full min-w-0 flex-nowrap items-center gap-1">
        <Button className={cn(primary, "shadow-lg shadow-primary/30")} aria-label="Start deal" onClick={() => onStartDeal?.(vehicle)}>
          <Handshake className="size-3.5" />
          <span className={label}>Deal</span>
        </Button>
        <Button variant="ghost" className={primary} aria-label="Request transfer" onClick={() => onTransfer?.(vehicle)}>
          <ArrowLeftRight className="size-3.5" />
          <span className={label}>Transfer</span>
        </Button>
        <Button variant="secondary" className={primary} aria-label={`Leads, ${leadCount}`} onClick={() => onLeads?.(vehicle)}>
          <User className="size-3.5" />
          <span className={label}>Leads</span>
        </Button>
        <Button variant="ghost" className={primary} aria-label="Share to customer" onClick={() => onShare?.(vehicle)}>
          <MessageSquare className="size-3.5" />
          <span className={label}>Share</span>
        </Button>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {onCreateLoad ? (
          <Button variant="outline" className="min-h-10 h-auto gap-1.5 whitespace-normal px-2 py-2 text-xs font-semibold" onClick={() => onCreateLoad(vehicle)}>
            <TruckIcon className="h-3.5 w-3.5 shrink-0" />
            Create Managed Load
          </Button>
        ) : null}
        {staffActions}
        {onQuoteClick ? (
          <Button variant="outline" className="min-h-10 h-auto gap-1.5 whitespace-normal border-border/60 px-2 py-2 text-xs font-semibold" onClick={onQuoteClick}>
            <TruckIcon className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
            Shipping Quote
          </Button>
        ) : null}
        <Button variant="outline" className="min-h-10 h-auto gap-1.5 whitespace-normal border-border/60 px-2 py-2 text-xs font-semibold" onClick={onDirections}>
          <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
          Directions
        </Button>
      </div>
    </section>
  );
}

export function InternalLeadsTab({
  vehicle,
  getToken,
  previewLeads,
  onLoaded,
}: {
  vehicle: Vehicle;
  getToken: () => Promise<string | null>;
  previewLeads?: VehicleLead[];
  onLoaded?: (leads: VehicleLead[], newestLeadAt: string | null) => void;
}) {
  const [leads, setLeads] = React.useState<VehicleLead[]>(previewLeads ? sortVehicleLeadsNewestFirst(previewLeads) : []);
  const [loading, setLoading] = React.useState(!previewLeads);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (previewLeads) {
      const sorted = sortVehicleLeadsNewestFirst(previewLeads);
      setLeads(sorted);
      setLoading(false);
      setError(null);
      onLoaded?.(sorted, sorted[0]?.createdAt || vehicle.newestLeadAt || null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    void getToken()
      .then(async (token) => {
        if (!token) throw new Error("Sign in to see leads.");
        const result = await fetchVehicleLeads(vehicle, token);
        if (cancelled) return;
        const sorted = sortVehicleLeadsNewestFirst(result.leads);
        setLeads(sorted);
        onLoaded?.(sorted, result.newestLeadAt);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load leads.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [getToken, onLoaded, previewLeads, vehicle]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading leads…
      </div>
    );
  }
  if (error) return <p className="text-sm text-destructive">{error}</p>;
  if (leads.length === 0) {
    return <p className="py-6 text-sm text-muted-foreground">No CRM leads are linked to this car yet.</p>;
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">Leads on this car</h3>
        <InternalLeadBadge count={leads.length} newestLeadAt={leads[0]?.createdAt || vehicle.newestLeadAt} />
      </div>
      <ul className="space-y-2">
        {leads.map((lead) => (
          <li key={lead.id}>
            <Link
              href={`/crm/leads?leadId=${encodeURIComponent(lead.id)}`}
              className="block rounded-xl border border-border bg-card px-3 py-2 hover:bg-muted"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold">
                  {lead.firstName} {lead.lastName}
                </p>
                <span className="text-[11px] font-semibold text-muted-foreground">{lead.status}</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {lead.source} · {lead.salesperson || "Unassigned"} · {leadAgeLabel(lead, formatLeadAge)}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function useVehicleLeads(
  vehicle: Vehicle,
  enabled: boolean,
  getToken: () => Promise<string | null>,
  previewLeads?: VehicleLead[],
) {
  const [leads, setLeads] = React.useState<VehicleLead[]>(previewLeads ? sortVehicleLeadsNewestFirst(previewLeads) : []);
  const [newestLeadAt, setNewestLeadAt] = React.useState<string | null>(vehicle.newestLeadAt || null);
  const [loaded, setLoaded] = React.useState(Boolean(previewLeads));

  React.useEffect(() => {
    if (!enabled) return;
    if (previewLeads) {
      const sorted = sortVehicleLeadsNewestFirst(previewLeads);
      setLeads(sorted);
      setNewestLeadAt(sorted[0]?.createdAt || vehicle.newestLeadAt || null);
      setLoaded(true);
      return;
    }
    let cancelled = false;
    void getToken()
      .then(async (token) => {
        if (!token || cancelled) return;
        const result = await fetchVehicleLeads(vehicle, token);
        if (cancelled) return;
        const sorted = sortVehicleLeadsNewestFirst(result.leads);
        setLeads(sorted);
        setNewestLeadAt(result.newestLeadAt);
        setLoaded(true);
      })
      .catch(() => {
        // The card count stays visible if the leads list cannot load yet.
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, getToken, previewLeads, vehicle]);

  return {
    leads,
    leadCount: loaded ? leads.length : leadCountOf(vehicle),
    newestLeadAt,
  };
}
