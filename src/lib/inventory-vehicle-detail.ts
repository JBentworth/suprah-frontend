import type { VehicleLead } from "./inventory-lead-match";

export type InternalDetailTab = "leads" | "overview" | "specs" | "features" | "internal";

export function sortVehicleLeadsNewestFirst(leads: VehicleLead[]): VehicleLead[] {
  return [...leads].sort((left, right) => {
    const leftTime = Date.parse(left.createdAt || left.lastContactAt || "") || 0;
    const rightTime = Date.parse(right.createdAt || right.lastContactAt || "") || 0;
    return rightTime - leftTime;
  });
}

export function internalDetailTabs(isAdmin: boolean): Array<{ id: InternalDetailTab; label: string }> {
  return [
    { id: "leads", label: "Leads" },
    { id: "overview", label: "Overview" },
    { id: "specs", label: "Full Specs" },
    { id: "features", label: "Features" },
    ...(isAdmin ? [{ id: "internal" as const, label: "Staff" }] : []),
  ];
}

export function leadAgeLabel(lead: Pick<VehicleLead, "createdAt" | "lastContactAt">, formatAge: (iso?: string | null) => string | null): string {
  return formatAge(lead.createdAt) || formatAge(lead.lastContactAt) || "—";
}
