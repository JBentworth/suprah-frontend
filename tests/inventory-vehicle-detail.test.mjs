import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  internalDetailTabs,
  sortVehicleLeadsNewestFirst,
} from '../src/lib/inventory-vehicle-detail.ts';

const read = (rel) => fs.readFileSync(fileURLToPath(new URL('../src/' + rel, import.meta.url)), 'utf8');

test('internal detail tabs put Leads first and keep the existing staff tabs', () => {
  assert.deepEqual(
    internalDetailTabs(true).map((tab) => tab.id),
    ['leads', 'overview', 'specs', 'features', 'internal'],
  );
  assert.deepEqual(
    internalDetailTabs(false).map((tab) => tab.label),
    ['Leads', 'Overview', 'Full Specs', 'Features'],
  );
});

test('vehicle leads sort newest first by created time', () => {
  const sorted = sortVehicleLeadsNewestFirst([
    { id: 'old', firstName: 'A', lastName: 'A', source: 'Web', status: 'New', assignedTo: null, salesperson: 'Unassigned', createdAt: '2026-12-17T10:00:00.000Z', lastContactAt: null, match: 'vin' },
    { id: 'new', firstName: 'B', lastName: 'B', source: 'Phone', status: 'Working', assignedTo: null, salesperson: 'Jordan', createdAt: '2026-12-19T10:00:00.000Z', lastContactAt: null, match: 'stock' },
  ]);
  assert.deepEqual(sorted.map((lead) => lead.id), ['new', 'old']);
});

test('the internal vehicle inspector hides customer CTAs and the monthly estimate', () => {
  const view = read('components/inventory/VehicleDetailView.tsx');
  assert.match(view, /internal = false/);
  assert.match(view, /\{!internal && \(/);
  assert.match(view, /Apply for Financing/);
  assert.match(view, /Ask the dealership/);
  assert.match(view, /mobileInspector && !internal/);
  assert.match(view, /hideTitle=\{internal\}/);
  assert.match(view, /internal\s*\?\s*internalDetailTabs/);
  assert.match(view, /tab === "leads" && internal/);
});

test('customer shop and saved vehicle details stay on the shopping layout', () => {
  const shop = read('app/(customer)/customer/shop/page.tsx');
  const saved = read('app/(customer)/customer/saved/page.tsx');
  assert.doesNotMatch(shop, /internal=\{/);
  assert.doesNotMatch(saved, /internal=\{/);
  assert.match(read('app/(dashboard)/inventory/page.tsx'), /internal=\{!isCustomer\}/);
});

test('mobile internal details put Work this car above the spec tiles and use a 2x2 spec grid', () => {
  const view = read('components/inventory/VehicleDetailView.tsx');
  const actionsAt = view.indexOf('<InternalActions');
  const specsAt = view.indexOf('Quick stats strip');
  const factsAt = view.indexOf('<InternalFacts');
  assert.ok(actionsAt > 0 && specsAt > actionsAt, 'Work this car sits above the spec tiles');
  assert.ok(factsAt > specsAt, 'internal facts stay below the spec tiles');
  assert.match(view, /internal\s*\?\s*"grid-cols-2 sm:grid-cols-4"/);
});

test('the vehicle detail preview route 404s in production', () => {
  const page = read('app/vehicle-detail-preview/page.tsx');
  assert.match(page, /process\.env\.NODE_ENV === "production"/);
  assert.match(page, /notFound\(\)/);
  assert.doesNotMatch(page, /Preview is available in development only/);
});

test('the leads tab loads GET \/api\/vehicles\/:id\/leads and links into CRM', () => {
  const panel = read('components/inventory/VehicleInternalPanel.tsx');
  const leads = read('lib/inventory-leads.ts');
  assert.match(panel, /fetchVehicleLeads/);
  assert.match(panel, /Leads on this car/);
  assert.match(panel, /\/crm\/leads\?leadId=/);
  assert.match(leads, /\/api\/vehicles\/\$\{vehicleId\}\/leads/);
});
