"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  Check,
  Copy,
  Handshake,
  Loader2,
  MapPin,
  MessageSquare,
  MoreHorizontal,
  Phone,
  TruckIcon,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { inventoryGlass } from "@/components/inventory/inventory-surface";
import { VehiclePhotoPlaceholder } from "@/components/inventory/VehiclePhotoPlaceholder";
import {
  InventoryShareDialog,
  InventoryTransferDialog,
} from "@/components/inventory/InventoryWorkDialogs";
import { InventoryStartDealDialog } from "@/components/inventory/InventoryStartDealDialog";
import { fetchVehicleLeads } from "@/lib/inventory-leads";
import type { VehicleLead } from "@/lib/inventory-lead-match";
import {
  internalDetailTabs,
  leadAgeLabel,
  leadCrmHref,
  nextUpLead,
  sortVehicleLeadsNewestFirst,
  vehicleActivityItems,
  type InternalDetailTab,
} from "@/lib/inventory-vehicle-detail";
import {
  agingTone,
  daysOnLotOf,
  formatLeadAge,
  formatMoney,
  isHotLead,
  locationLabel,
  vehicleTitle,
  workStatus,
} from "@/lib/inventory-workbench";
import { splitVehicleOptions } from "@/lib/vehicle-options";
import { cn, resolveImageUrl } from "@/lib/utils";
import { toast } from "@/lib/readable-toast";
import { useAuth } from "@/providers/AuthProvider";
import { useOrg } from "@/hooks/useOrg";
import type { Vehicle } from "@/types/inventory";

const FALLBACK = "/vehicle-placeholder.jpg";

const AGE_CHIP = {
  fresh: "border-emerald-400/50 bg-emerald-950/80 text-emerald-100",
  watch: "border-amber-400/50 bg-amber-950/80 text-amber-100",
  stale: "border-rose-400/50 bg-rose-950/80 text-rose-100",
  aged: "border-rose-400/50 bg-rose-950/80 text-rose-100",
};

const AGE_TEXT = {
  fresh: "text-emerald-600 dark:text-emerald-300",
  watch: "text-amber-600 dark:text-amber-300",
  stale: "text-rose-600 dark:text-rose-300",
  aged: "text-rose-600 dark:text-rose-300",
};

const STATUS_CHIP: Record<string, string> = {
  Ready: "border-emerald-500/40 bg-emerald-950/80 text-emerald-200",
  "In recon": "border-amber-500/40 bg-amber-950/80 text-amber-200",
  Hold: "border-violet-500/40 bg-violet-950/80 text-violet-200",
  "In transit": "border-sky-500/40 bg-sky-950/80 text-sky-200",
  "Sold pending": "border-rose-500/40 bg-rose-950/80 text-rose-200",
  Other: "border-border bg-background/90 text-muted-foreground",
};

export function VehicleInternalCockpit({
  vehicle,
  previewAdmin = false,
  previewLeads,
  getToken: getTokenProp,
  staffActions,
  onCreateLoad,
  onQuoteClick,
  onStartDeal,
  onTransfer,
  onShare,
}: {
  vehicle: Vehicle;
  previewAdmin?: boolean;
  previewLeads?: VehicleLead[];
  getToken?: () => Promise<string | null>;
  staffActions?: React.ReactNode;
  onCreateLoad?: (vehicle: Vehicle) => void;
  onQuoteClick?: () => void;
  onStartDeal?: (vehicle: Vehicle) => void;
  onTransfer?: (vehicle: Vehicle) => void;
  onShare?: (vehicle: Vehicle) => void;
}) {
  const { userRole, isSuperAdmin } = useOrg();
  const { getToken: authGetToken } = useAuth();
  const getToken = getTokenProp || authGetToken;
  const isAdmin = previewAdmin || userRole === "admin" || userRole === "super_admin" || isSuperAdmin;
  const [leads, setLeads] = React.useState<VehicleLead[]>(previewLeads ? sortVehicleLeadsNewestFirst(previewLeads) : []);
  const [loadingLeads, setLoadingLeads] = React.useState(!previewLeads);
  const [tab, setTab] = React.useState<InternalDetailTab>("leads");
  const [moreOpen, setMoreOpen] = React.useState(false);
  const [dealOpen, setDealOpen] = React.useState(false);
  const [transferOpen, setTransferOpen] = React.useState(false);
  const [shareOpen, setShareOpen] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [hot, setHot] = React.useState(false);

  const activity = React.useMemo(() => vehicleActivityItems(vehicle), [vehicle]);
  const tabs = internalDetailTabs(isAdmin, { hasActivity: activity.length > 0 });
  const days = daysOnLotOf(vehicle);
  const tone = agingTone(days);
  const status = workStatus(vehicle);
  const nextLead = nextUpLead(leads);
  const newestLeadAt = nextLead?.createdAt || vehicle.newestLeadAt || null;
  const margin = isAdmin && vehicle.cost && vehicle.price ? vehicle.price - vehicle.cost : null;
  const photo = resolveImageUrl(vehicle.image) || vehicle.images?.map((image) => resolveImageUrl(image)).find(Boolean) || FALLBACK;

  React.useEffect(() => {
    setHot(leads.length > 0 && isHotLead(newestLeadAt));
  }, [leads.length, newestLeadAt]);

  React.useEffect(() => {
    if (previewLeads) {
      setLeads(sortVehicleLeadsNewestFirst(previewLeads));
      setLoadingLeads(false);
      return;
    }
    let cancelled = false;
    setLoadingLeads(true);
    void getToken()
      .then(async (token) => {
        if (!token) throw new Error("Sign in to see leads.");
        const result = await fetchVehicleLeads(vehicle, token);
        if (!cancelled) setLeads(sortVehicleLeadsNewestFirst(result.leads));
      })
      .catch(() => {
        if (!cancelled) setLeads([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingLeads(false);
      });
    return () => {
      cancelled = true;
    };
  }, [getToken, previewLeads, vehicle]);

  React.useEffect(() => {
    if (!tabs.some((item) => item.id === tab)) setTab("leads");
  }, [tab, tabs]);

  const copyVin = async () => {
    if (!vehicle.vin) return;
    await navigator.clipboard.writeText(vehicle.vin);
    setCopied(true);
    toast.success("VIN copied");
    window.setTimeout(() => setCopied(false), 1600);
  };

  const openDeal = () => (onStartDeal ? onStartDeal(vehicle) : setDealOpen(true));
  const openTransfer = () => (onTransfer ? onTransfer(vehicle) : setTransferOpen(true));
  const openShare = () => (onShare ? onShare(vehicle) : setShareOpen(true));
  const openDirections = () => {
    const dest = encodeURIComponent(`${vehicle.dealerName || "Dealership"} ${vehicle.location || ""}`.trim());
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${dest}`, "_blank");
  };

  const pulse = (
    <div className="grid grid-cols-4 gap-1.5">
      <PulseStat label="Leads" value={loadingLeads ? "…" : `${leads.length}`} hint={formatLeadAge(newestLeadAt) || "none"} hot={hot} />
      <PulseStat label="Days" value={`${days}d`} hint="in stock" valueClass={AGE_TEXT[tone]} />
      <PulseStat label="Lot" value={locationLabel(vehicle.location)} hint="location" />
      {margin !== null ? <PulseStat label="Margin" value={formatMoney(margin)} hint="admin" /> : <PulseStat label="Status" value={status} hint={vehicle.currentStep || "lot"} />}
    </div>
  );

  const nextUp = (
    <NextUpCard
      lead={nextLead}
      loading={loadingLeads}
      onShare={openShare}
    />
  );

  const facts = <FactsList vehicle={vehicle} showCost={isAdmin} onDirections={openDirections} />;

  return (
    <div className="flex h-full min-h-0 flex-col bg-background lg:flex-row">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain lg:pb-6">
        <HeroPhoto vehicle={vehicle} photo={photo} status={status} days={days} tone={tone} leadCount={leads.length} hot={hot} />
        <div className="space-y-4 px-3 py-3 sm:px-5">
          <div>
            <h1 className="text-lg font-black tracking-tight text-foreground sm:text-xl">{vehicleTitle(vehicle)}</h1>
            <div className="mt-1 flex min-w-0 items-center gap-2 font-mono text-[11px] text-muted-foreground">
              <span>#{vehicle.stockNumber || "—"}</span>
              <span className="truncate">{vehicle.vin || "No VIN"}</span>
              <button type="button" className="inline-flex h-11 w-11 items-center justify-center rounded-lg" onClick={() => void copyVin()} aria-label="Copy VIN">
                {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-3 lg:hidden">
            <p className="text-2xl font-black tabular-nums text-foreground">{formatMoney(vehicle.price)}</p>
            {pulse}
            {nextUp}
            {facts}
          </div>

          <div className="hidden lg:block">{facts}</div>

          <div className="flex flex-wrap gap-1 border-b border-border/60">
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                data-tab={item.id}
                onClick={() => setTab(item.id)}
                className={cn(
                  "relative min-h-11 px-3 text-sm font-semibold",
                  tab === item.id ? "text-primary after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary" : "text-muted-foreground",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          {tab === "leads" ? <LeadsList leads={leads} loading={loadingLeads} hot={hot} /> : null}
          {tab === "activity" ? <ActivityList items={activity} /> : null}
          {tab === "specs" ? <SpecsList vehicle={vehicle} /> : null}
          {tab === "internal" && isAdmin ? <StaffList vehicle={vehicle} /> : null}
        </div>
      </div>

      <aside className="hidden w-80 shrink-0 border-l border-border/50 lg:flex lg:flex-col xl:w-96">
        <div className={cn(inventoryGlass, "m-4 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4")}>
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.16em] text-muted-foreground">Work this car</p>
            <p className="mt-1 text-3xl font-black tabular-nums">{formatMoney(vehicle.price)}</p>
          </div>
          {pulse}
          {nextUp}
          <ActionStack
            onDeal={openDeal}
            onTransfer={openTransfer}
            onLeads={() => setTab("leads")}
            onShare={openShare}
            onMore={() => setMoreOpen(true)}
          />
        </div>
      </aside>

      <div className="shrink-0 border-t border-border/60 bg-background/95 px-2 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-xl lg:hidden">
        <div className="flex min-w-0 items-center gap-1">
          <Button className="h-11 min-h-11 min-w-0 flex-1 px-1 text-xs shadow-lg shadow-primary/30" onClick={openDeal}>
            <Handshake className="size-4" /> Deal
          </Button>
          <Button variant="ghost" className="h-11 min-h-11 min-w-0 flex-1 px-1 text-xs" onClick={openTransfer}>
            <ArrowLeftRight className="size-4" /> Transfer
          </Button>
          <Button variant="secondary" className="h-11 min-h-11 min-w-0 flex-1 px-1 text-xs" onClick={() => setTab("leads")}>
            <User className="size-4" /> Leads
          </Button>
          <Button variant="ghost" className="h-11 min-h-11 min-w-0 flex-1 px-1 text-xs" onClick={openShare}>
            <MessageSquare className="size-4" /> Share
          </Button>
          <Button variant="ghost" className="h-11 w-11 shrink-0 p-0" aria-label="More actions" onClick={() => setMoreOpen(true)}>
            <MoreHorizontal className="size-4" />
          </Button>
        </div>
      </div>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl">
          <SheetHeader>
            <SheetTitle>More actions</SheetTitle>
          </SheetHeader>
          <div className="grid gap-2 p-4">
            {onCreateLoad ? (
              <Button variant="outline" className="h-11 justify-start" onClick={() => { setMoreOpen(false); onCreateLoad(vehicle); }}>
                <TruckIcon className="size-4" /> Create Managed Load
              </Button>
            ) : null}
            {staffActions}
            {onQuoteClick ? (
              <Button variant="outline" className="h-11 justify-start" onClick={() => { setMoreOpen(false); onQuoteClick(); }}>
                <TruckIcon className="size-4" /> Shipping Quote
              </Button>
            ) : null}
            <Button variant="outline" className="h-11 justify-start" onClick={() => { setMoreOpen(false); openDirections(); }}>
              <MapPin className="size-4" /> Directions
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      <InventoryStartDealDialog vehicle={vehicle} open={dealOpen} onOpenChange={setDealOpen} getToken={getToken} previewLeads={previewLeads} />
      <InventoryTransferDialog vehicle={vehicle} open={transferOpen} onOpenChange={setTransferOpen} />
      <InventoryShareDialog vehicle={vehicle} open={shareOpen} onOpenChange={setShareOpen} getToken={getToken} previewLeads={previewLeads} />
    </div>
  );
}

function HeroPhoto({
  vehicle,
  photo,
  status,
  days,
  tone,
  leadCount,
  hot,
}: {
  vehicle: Vehicle;
  photo: string;
  status: string;
  days: number;
  tone: keyof typeof AGE_CHIP;
  leadCount: number;
  hot: boolean;
}) {
  const [loaded, setLoaded] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const imgRef = React.useRef<HTMLImageElement | null>(null);
  const src = failed ? FALLBACK : photo;

  React.useEffect(() => {
    setLoaded(false);
    setFailed(false);
  }, [photo]);

  React.useEffect(() => {
    const image = imgRef.current;
    if (image?.complete && image.naturalWidth > 0) setLoaded(true);
  }, [src]);

  return (
    <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted">
      {!loaded ? <VehiclePhotoPlaceholder loading /> : null}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imgRef}
        src={src}
        alt=""
        loading="eager"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={cn("absolute inset-0 h-full w-full object-cover", loaded ? "opacity-100" : "opacity-0")}
      />
      <span className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-linear-to-t from-black/80 to-transparent" />
      <span className={cn("absolute left-3 top-3 rounded-full border px-2 py-0.5 text-[11px] font-semibold", STATUS_CHIP[status] || STATUS_CHIP.Other)}>{status}</span>
      <span className={cn("absolute right-3 top-3 rounded-full border px-2 py-0.5 text-[11px] font-semibold", AGE_CHIP[tone])}>{days}d</span>
      <span className={cn(
        "absolute bottom-3 left-3 inline-flex h-8 items-center gap-1 rounded-full border px-2.5 text-xs font-black",
        hot ? "border-primary/40 bg-primary text-primary-foreground" : leadCount < 1 ? "border-white/10 bg-black/40 text-white/55" : "border-white/25 bg-black/70 text-white",
      )}>
        <User className="size-3.5" />
        {leadCount} {leadCount === 1 ? "lead" : "leads"}
      </span>
      <span className="absolute bottom-3 right-3 text-lg font-black tabular-nums text-white drop-shadow">{formatMoney(vehicle.price)}</span>
    </div>
  );
}

function PulseStat({
  label,
  value,
  hint,
  hot,
  valueClass,
}: {
  label: string;
  value: string;
  hint: string;
  hot?: boolean;
  valueClass?: string;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-border/50 bg-muted/20 px-2.5 py-2">
      <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground/70">{label}</p>
      <p className={cn("truncate text-xs font-black sm:text-sm", hot ? "text-primary" : valueClass)}>{value}</p>
      <p className="truncate text-[11px] text-muted-foreground">{hint}</p>
    </div>
  );
}

function NextUpCard({
  lead,
  loading,
  onShare,
}: {
  lead: VehicleLead | null;
  loading: boolean;
  onShare: () => void;
}) {
  if (loading) {
    return (
      <div className={cn(inventoryGlass, "flex items-center gap-2 p-3 text-sm text-muted-foreground")}>
        <Loader2 className="h-4 w-4 animate-spin" /> Checking who wants this car…
      </div>
    );
  }
  if (!lead) {
    return (
      <div className={cn(inventoryGlass, "space-y-3 p-3")}>
        <p className="text-sm font-semibold">No open leads on this car</p>
        <p className="text-xs text-muted-foreground">Share it with a customer to start the next conversation.</p>
        <Button className="h-11 w-full" onClick={onShare}>
          <MessageSquare className="size-4" /> Share to customer
        </Button>
      </div>
    );
  }
  const crm = leadCrmHref(lead.id);
  return (
    <div className={cn(inventoryGlass, "space-y-3 p-3")}>
      <p className="text-[11px] font-black uppercase tracking-[0.16em] text-muted-foreground">Next up</p>
      <div>
        <p className="text-sm font-semibold">{lead.firstName} {lead.lastName}</p>
        <p className="text-xs text-muted-foreground">
          {lead.source} · {lead.status} · {leadAgeLabel(lead, formatLeadAge)} · {lead.salesperson || "Unassigned"}
        </p>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Button variant="outline" className="h-11" asChild>
          <a href={lead.phone ? `tel:${lead.phone}` : crm}><Phone className="size-4" /> Call</a>
        </Button>
        <Button variant="outline" className="h-11" asChild>
          <a href={lead.phone ? `sms:${lead.phone}` : crm}><MessageSquare className="size-4" /> Text</a>
        </Button>
        <Button className="h-11" asChild>
          <Link href={crm}>CRM</Link>
        </Button>
      </div>
    </div>
  );
}

function FactsList({
  vehicle,
  showCost,
  onDirections,
}: {
  vehicle: Vehicle;
  showCost: boolean;
  onDirections: () => void;
}) {
  const rows = [
    ["Lot", locationLabel(vehicle.location)],
    ["Recon", vehicle.currentStep || "—"],
    ["Source", vehicle.source || vehicle.acquisitionSource || "—"],
    showCost ? ["Cost", vehicle.cost ? formatMoney(vehicle.cost) : "—"] : null,
  ].filter((row): row is [string, string] => Boolean(row));

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-x-4 gap-y-2">
        {rows.map(([label, value]) => (
          <div key={label} className="min-w-0 border-b border-border/40 py-1.5">
            <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground/70">{label}</p>
            <p className="truncate text-sm font-semibold">{value}</p>
          </div>
        ))}
      </div>
      <button type="button" onClick={onDirections} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary">
        <MapPin className="size-4" /> Directions to {locationLabel(vehicle.location)}
      </button>
    </div>
  );
}

function LeadsList({ leads, loading, hot }: { leads: VehicleLead[]; loading: boolean; hot: boolean }) {
  if (loading) return <p className="py-6 text-sm text-muted-foreground">Loading leads…</p>;
  if (leads.length === 0) return <p className="py-6 text-sm text-muted-foreground">No CRM leads are linked to this car yet.</p>;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Leads on this car</h2>
        <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-black", hot ? "bg-primary text-primary-foreground" : "bg-muted text-foreground")}>
          {leads.length} {leads.length === 1 ? "lead" : "leads"}
        </span>
      </div>
      <ul className="space-y-2">
        {leads.map((lead) => (
          <li key={lead.id}>
            <Link href={leadCrmHref(lead.id)} className="block rounded-xl border border-border bg-card px-3 py-2 hover:bg-muted">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold">{lead.firstName} {lead.lastName}</p>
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

function ActivityList({ items }: { items: ReturnType<typeof vehicleActivityItems> }) {
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item.id} className="rounded-xl border border-border/60 px-3 py-2">
          <p className="text-sm font-semibold">{item.label}</p>
          <p className="text-xs text-muted-foreground">{item.detail}</p>
        </li>
      ))}
    </ul>
  );
}

function SpecsList({ vehicle }: { vehicle: Vehicle }) {
  const options = splitVehicleOptions(vehicle.options);
  const groups = [
    {
      title: "Identity",
      rows: [
        ["Year", vehicle.year],
        ["Make", vehicle.make],
        ["Model", vehicle.model],
        ["Trim", vehicle.trim],
        ["Stock #", vehicle.stockNumber],
        ["VIN", vehicle.vin],
        ["Body", vehicle.bodyStyle],
      ],
    },
    {
      title: "Condition",
      rows: [
        ["Mileage", vehicle.mileage ? `${vehicle.mileage.toLocaleString()} mi` : "—"],
        ["Fuel", vehicle.fuelType],
        ["Transmission", vehicle.transmission],
        ["Drive", vehicle.driveTrain],
        ["Engine", vehicle.engine],
        ["Exterior", vehicle.exteriorColor || vehicle.color],
        ["Interior", vehicle.interiorColor],
      ],
    },
  ];
  return (
    <div className="space-y-5">
      {groups.map((group) => (
        <section key={group.title}>
          <h3 className="mb-2 text-[11px] font-black uppercase tracking-widest text-muted-foreground">{group.title}</h3>
          <div className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
            {group.rows.filter(([, value]) => value).map(([label, value]) => (
              <div key={String(label)} className="flex items-start justify-between gap-3 border-b border-border/40 py-2">
                <span className="text-xs text-muted-foreground">{label}</span>
                <span className="text-right text-xs font-semibold">{value}</span>
              </div>
            ))}
          </div>
        </section>
      ))}
      {options.length > 0 ? (
        <section>
          <h3 className="mb-2 text-[11px] font-black uppercase tracking-widest text-muted-foreground">Features</h3>
          <ul className="space-y-1.5">
            {options.map((option) => (
              <li key={option} className="text-sm text-foreground">{option}</li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function StaffList({ vehicle }: { vehicle: Vehicle }) {
  const profit = vehicle.cost && vehicle.price ? vehicle.price - vehicle.cost : null;
  return (
    <div className="grid grid-cols-2 gap-3">
      <PulseStat label="Cost" value={vehicle.cost ? formatMoney(vehicle.cost) : "—"} hint="admin" />
      <PulseStat label="Price" value={formatMoney(vehicle.price)} hint="asking" />
      <PulseStat label="Margin" value={profit !== null ? formatMoney(profit) : "—"} hint="price − cost" />
      <PulseStat label="Recon" value={vehicle.currentStep || "—"} hint="stage" />
    </div>
  );
}

function ActionStack({
  onDeal,
  onTransfer,
  onLeads,
  onShare,
  onMore,
}: {
  onDeal: () => void;
  onTransfer: () => void;
  onLeads: () => void;
  onShare: () => void;
  onMore: () => void;
}) {
  return (
    <div className="grid gap-2">
      <Button className="h-11" onClick={onDeal}><Handshake className="size-4" /> Deal</Button>
      <Button variant="outline" className="h-11" onClick={onTransfer}><ArrowLeftRight className="size-4" /> Transfer</Button>
      <Button variant="secondary" className="h-11" onClick={onLeads}><User className="size-4" /> Leads</Button>
      <Button variant="outline" className="h-11" onClick={onShare}><MessageSquare className="size-4" /> Share</Button>
      <Button variant="ghost" className="h-11" onClick={onMore}><MoreHorizontal className="size-4" /> More</Button>
    </div>
  );
}
