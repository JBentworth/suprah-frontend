import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  internalDetailTabs,
  nextUpLead,
  sortVehicleLeadsNewestFirst,
  vehicleActivityItems,
} from '../src/lib/inventory-vehicle-detail.ts';

const read = (rel) => fs.readFileSync(fileURLToPath(new URL('../src/' + rel, import.meta.url)), 'utf8');

test('internal cockpit tabs put Leads first and hide Activity when there is no history', () => {
  assert.deepEqual(
    internalDetailTabs(true).map((tab) => tab.id),
    ['leads', 'specs', 'internal'],
  );
  assert.deepEqual(
    internalDetailTabs(false, { hasActivity: true }).map((tab) => tab.label),
    ['Leads', 'Activity', 'Specs'],
  );
});

test('vehicle leads sort newest first and Next up uses the newest lead', () => {
  const leads = [
    { id: 'old', firstName: 'A', lastName: 'A', source: 'Web', status: 'New', assignedTo: null, salesperson: 'Unassigned', createdAt: '2026-12-17T10:00:00.000Z', lastContactAt: null, match: 'vin' },
    { id: 'new', firstName: 'B', lastName: 'B', source: 'Phone', status: 'Working', assignedTo: null, salesperson: 'Jordan', createdAt: '2026-12-19T10:00:00.000Z', lastContactAt: null, match: 'stock' },
  ];
  assert.deepEqual(sortVehicleLeadsNewestFirst(leads).map((lead) => lead.id), ['new', 'old']);
  assert.equal(nextUpLead(leads)?.id, 'new');
  assert.equal(nextUpLead([]), null);
});

test('activity stays hidden unless the vehicle record already has history fields', () => {
  assert.equal(vehicleActivityItems({ id: 'v1' }).length, 0);
  assert.ok(vehicleActivityItems({ id: 'v1', dateAdded: '2026-12-01T00:00:00.000Z', status: 'Ready for Sale' }).length > 0);
});

test('the internal cockpit replaces the shopping detail and hides customer CTAs', () => {
  const view = read('components/inventory/VehicleDetailView.tsx');
  const cockpit = read('components/inventory/VehicleInternalCockpit.tsx');
  assert.match(view, /if \(props\.internal\)/);
  assert.match(view, /VehicleInternalCockpit/);
  assert.match(view, /Apply for Financing/);
  assert.match(view, /Ask the dealership/);
  assert.doesNotMatch(cockpit, /Apply for Financing/);
  assert.doesNotMatch(cockpit, /Ask the dealership/);
  assert.doesNotMatch(cockpit, /\/mo/);
  assert.match(cockpit, /aspect-\[16\/10\]/);
  assert.match(cockpit, /Next up/);
  assert.match(cockpit, /Share to customer/);
  assert.match(cockpit, /safe-area-inset-bottom/);
  assert.match(cockpit, /More actions/);
  assert.match(cockpit, /tel:/);
  assert.match(cockpit, /sms:/);
});

test('customer shop and saved vehicle details stay on the shopping layout', () => {
  const shop = read('app/(customer)/customer/shop/page.tsx');
  const saved = read('app/(customer)/customer/saved/page.tsx');
  assert.doesNotMatch(shop, /internal=\{/);
  assert.doesNotMatch(saved, /internal=\{/);
  assert.match(read('app/(dashboard)/inventory/page.tsx'), /internal=\{!isCustomer\}/);
});

test('the vehicle detail preview route 404s in production', () => {
  const page = read('app/vehicle-detail-preview/page.tsx');
  assert.match(page, /process\.env\.NODE_ENV === "production"/);
  assert.match(page, /notFound\(\)/);
});

test('the leads tab loads GET \/api\/vehicles\/:id\/leads and links into CRM', () => {
  const cockpit = read('components/inventory/VehicleInternalCockpit.tsx');
  const leads = read('lib/inventory-leads.ts');
  assert.match(cockpit, /fetchVehicleLeads/);
  assert.match(cockpit, /Leads on this car/);
  assert.match(read('lib/inventory-vehicle-detail.ts'), /\/crm\/leads\?leadId=/);
  assert.match(leads, /\/api\/vehicles\/\$\{vehicleId\}\/leads/);
});
