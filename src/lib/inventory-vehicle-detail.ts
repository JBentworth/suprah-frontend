import type { Vehicle } from "../types/inventory";
import type { VehicleLead } from "./inventory-lead-match";

export type InternalDetailTab = "leads" | "activity" | "specs" | "internal";

export interface VehicleActivityItem {
  id: string;
  label: string;
  detail: string;
  at: string | null;
}

export function sortVehicleLeadsNewestFirst(leads: VehicleLead[]): VehicleLead[] {
  return [...leads].sort((left, right) => {
    const leftTime = Date.parse(left.createdAt || left.lastContactAt || "") || 0;
    const rightTime = Date.parse(right.createdAt || right.lastContactAt || "") || 0;
    return rightTime - leftTime;
  });
}

export function nextUpLead(leads: VehicleLead[]): VehicleLead | null {
  return sortVehicleLeadsNewestFirst(leads)[0] || null;
}

export function vehicleActivityItems(vehicle: Vehicle): VehicleActivityItem[] {
  const items: VehicleActivityItem[] = [];
  if (vehicle.dateAdded) {
    items.push({ id: "added", label: "Added to inventory", detail: vehicle.status || "On the lot", at: vehicle.dateAdded });
  }
  if (vehicle.priceUpdatedAt) {
    items.push({
      id: "price",
      label: "Price updated",
      detail: vehicle.price ? `$${vehicle.price.toLocaleString("en-US")}` : "Price pending",
      at: vehicle.priceUpdatedAt,
    });
  }
  if (vehicle.reconStartDate) {
    items.push({
      id: "recon",
      label: "Recon started",
      detail: vehicle.currentStep || "In recon",
      at: vehicle.reconStartDate,
    });
  }
  if (vehicle.status) {
    items.push({
      id: "status",
      label: "Current status",
      detail: vehicle.status,
      at: vehicle.stepEnteredAt || vehicle.dateAdded || null,
    });
  }
  for (const [index, note] of (vehicle.notes || []).entries()) {
    items.push({
      id: `note-${index}`,
      label: "Staff note",
      detail: note.text,
      at: note.date || null,
    });
  }
  return items.sort((left, right) => (Date.parse(right.at || "") || 0) - (Date.parse(left.at || "") || 0));
}

export function internalDetailTabs(
  isAdmin: boolean,
  options?: { hasActivity?: boolean },
): Array<{ id: InternalDetailTab; label: string }> {
  return [
    { id: "leads", label: "Leads" },
    ...(options?.hasActivity ? [{ id: "activity" as const, label: "Activity" }] : []),
    { id: "specs", label: "Specs" },
    ...(isAdmin ? [{ id: "internal" as const, label: "Staff" }] : []),
  ];
}

export function leadAgeLabel(lead: Pick<VehicleLead, "createdAt" | "lastContactAt">, formatAge: (iso?: string | null) => string | null): string {
  return formatAge(lead.createdAt) || formatAge(lead.lastContactAt) || "—";
}

export function leadCrmHref(leadId: string): string {
  return `/crm/leads?leadId=${encodeURIComponent(leadId)}`;
}
