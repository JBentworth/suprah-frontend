import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));

function load(file) {
  const { outputText } = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const cjs = { exports: {} };
  const requireLib = (specifier) => {
    if (specifier === './types') return {};
    throw new Error(`unexpected import ${specifier}`);
  };
  new Function('exports', 'require', 'module', outputText)(cjs.exports, requireLib, cjs);
  return cjs.exports;
}

const agreement = load(path.join(SRC, 'lib/test-drive/agreement.ts'));

function readSrc(rel) {
  return fs.readFileSync(fileURLToPath(new URL(`../${rel}`, import.meta.url)), 'utf8');
}

const sampleAgreement = {
  success: true,
  data: {
    reused: false,
    agreement: {
      id: 'td-1',
      status: 'awaiting_signature',
      leadId: 'lead-1',
      dealId: null,
      customer: { firstName: 'Maria', lastName: 'Santos', phone: '8015550148' },
      vehicles: [
        {
          id: 'car-1',
          vehicleId: 'veh-1',
          year: 2022,
          make: 'Toyota',
          model: 'RAV4',
          trim: 'XLE',
          stockNumber: 'A22148',
          vin: '2T3P1RFV5NW123456',
          addedAt: '2026-12-21T18:12:00.000Z',
          source: 'lead',
        },
      ],
      signingToken: 'tok-1',
      signingUrl: '/test-drive/tok-1',
      createdAt: '2026-12-21T18:12:00.000Z',
    },
  },
};

test('start-from-lead payload keeps the lead car and customer', () => {
  const started = agreement.readStartResult(sampleAgreement);
  assert.equal(started.reused, false);
  assert.equal(started.agreement.customer.firstName, 'Maria');
  assert.equal(started.agreement.vehicles[0].stockNumber, 'A22148');
  assert.equal(started.agreement.vehicles[0].source, 'lead');
  assert.equal(agreement.vehicleTitle(started.agreement.vehicles[0]), '2022 Toyota RAV4 XLE');
});

test('public signing view does not need staff ids', () => {
  const view = agreement.readPublicView({
    data: {
      dealershipName: 'Action Auto Utah',
      customerFirstName: 'Maria',
      customerName: 'Maria Santos',
      status: 'awaiting_signature',
      vehicles: sampleAgreement.data.agreement.vehicles,
      licenseAttached: false,
    },
  });
  assert.equal(view.customerFirstName, 'Maria');
  assert.equal(view.vehicles.length, 1);
  assert.equal(view.licenseAttached, false);
  assert.equal(agreement.customerCanSign(view, true, true), true);
  assert.equal(agreement.customerCanSign(view, false, true), false);
});

test('adding a car is allowed before and after signing', () => {
  assert.equal(agreement.canAddVehicle('awaiting_signature'), true);
  assert.equal(agreement.canAddVehicle('signed'), true);
  assert.equal(agreement.canAddVehicle('expired'), false);
});

test('staff and public paths match the documented contract', () => {
  assert.equal(agreement.startFromLeadPath('lead-1'), '/api/crm/test-drive-agreements/from-lead/lead-1');
  assert.equal(agreement.startFromDealPath('deal-1'), '/api/crm/test-drive-agreements/from-deal/deal-1');
  assert.equal(agreement.addVehiclePath('td-1'), '/api/crm/test-drive-agreements/td-1/vehicles');
  assert.equal(agreement.dealAgreementsPath('deal-1'), '/api/crm/deal-desk/deals/deal-1/test-drive-agreements');
  assert.equal(agreement.attachToDealPath('deal-1'), '/api/crm/deal-desk/deals/deal-1/test-drive-agreement/attach');
  assert.equal(agreement.publicTestDrivePath('tok-1'), '/api/public/test-drive/tok-1');
});

test('customer signing links stay public and unlogged', () => {
  const auth = readSrc('src/providers/AuthProvider.tsx');
  const proxy = readSrc('src/proxy.ts');
  const logger = readSrc('src/components/layout/PageViewLogger.tsx');
  assert.match(auth, /\/test-drive/);
  assert.match(proxy, /'\/test-drive'/);
  assert.match(logger, /\/test-drive/);
});

test('lead details and Deal Desk both start or show a test drive', () => {
  const lead = readSrc('src/components/leads/LeadDetailsPanel.tsx');
  const desk = readSrc('src/components/deal-desk/DealWorkspace.tsx');
  assert.match(lead, /StartTestDriveButton/);
  assert.match(desk, /TestDrivePanel/);
});
