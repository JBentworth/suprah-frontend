/**
 * Test drive agreements — parsers and display helpers.
 *
 * The UI is written against docs/test-drive-agreements-api.md. Extra fields
 * on a payload are ignored. Missing optional fields get a safe default so a
 * slightly different backend shape still renders.
 */

import type {
  AgreementStatus,
  PublicTestDriveResult,
  PublicTestDriveView,
  StartAgreementResult,
  TestDriveAgreement,
  TestDriveCustomer,
  TestDriveLicense,
  TestDrivePerson,
  TestDriveSignature,
  TestDriveVehicle,
  VehicleSource,
} from './types';

export const TEST_DRIVE_PREFIX = '/api/crm/test-drive-agreements';
export const STORE_TIME_ZONE = 'America/Denver';

export const DEFAULT_AGREEMENT_TEXT = [
  'Action Auto Utah Test Drive Agreement',
  '',
  'I confirm that I hold a valid driver\'s license and that I will drive the vehicle(s) listed on this agreement carefully, obey traffic laws, and return the vehicle(s) to the dealership.',
  '',
  'I understand that I am responsible for the vehicle(s) while they are in my care, including tickets, damage, and loss, except as covered by the dealership\'s insurance and applicable law.',
  '',
  'Additional vehicles may be added to this same agreement later. I do not need to sign again for those cars.',
  '',
  'By signing, I agree to these terms and I confirm that the license photo I attached is mine.',
].join('\n');

const STATUSES = new Set<AgreementStatus>(['awaiting_signature', 'signed', 'expired', 'cancelled']);
const SOURCES = new Set<VehicleSource>(['lead', 'deal', 'staff']);

const text = (value: unknown, max = 400): string => {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, max);
};

const isoOrEmpty = (value: unknown): string => {
  const raw = text(value, 40);
  if (!raw) return '';
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : '';
};

const yearOf = (value: unknown): number | null => {
  const n = typeof value === 'number' ? value : Number(text(value, 8));
  return Number.isInteger(n) && n >= 1900 && n <= 2100 ? n : null;
};

export function unwrapPayload(body: unknown): unknown {
  if (!body || typeof body !== 'object') return body;
  const record = body as Record<string, unknown>;
  if ('data' in record) return record.data;
  return body;
}

export function apiMessage(body: unknown, fallback: string): string {
  if (!body || typeof body !== 'object') return fallback;
  const record = body as Record<string, unknown>;
  const message = text(record.message, 240);
  return message || fallback;
}

function readPerson(value: unknown): TestDrivePerson | null {
  if (!value || typeof value !== 'object') {
    const name = text(value, 80);
    return name ? { name } : null;
  }
  const record = value as Record<string, unknown>;
  const name = text(record.name ?? record.fullName, 80);
  if (!name) return null;
  const id = text(record.id ?? record._id, 80);
  return id ? { id, name } : { name };
}

export function vehicleTitle(vehicle: Pick<TestDriveVehicle, 'year' | 'make' | 'model' | 'trim'>): string {
  return [vehicle.year, vehicle.make, vehicle.model, vehicle.trim].filter(Boolean).join(' ') || 'Vehicle';
}

export function customerName(customer: TestDriveCustomer): string {
  return [customer.firstName, customer.lastName].filter(Boolean).join(' ') || 'Customer';
}

export function readVehicle(value: unknown, index = 0): TestDriveVehicle | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  const nested = record.vehicle && typeof record.vehicle === 'object' ? (record.vehicle as Record<string, unknown>) : record;
  const make = text(nested.make, 40);
  const model = text(nested.model, 40);
  const stockNumber = text(nested.stockNumber ?? nested.stock, 32) || null;
  const vin = text(nested.vin, 24) || null;
  if (!make && !model && !stockNumber && !vin) return null;
  const sourceRaw = text(record.source ?? nested.source, 16) as VehicleSource;
  return {
    id: text(record.id ?? record._id ?? nested.id, 80) || `car-${index + 1}`,
    vehicleId: text(record.vehicleId ?? nested.vehicleId ?? nested.id, 80) || null,
    year: yearOf(nested.year),
    make,
    model,
    trim: text(nested.trim, 40) || null,
    stockNumber,
    vin,
    photoUrl: text(nested.photoUrl ?? nested.image ?? nested.photo, 500) || null,
    addedAt: isoOrEmpty(record.addedAt ?? nested.addedAt) || new Date(0).toISOString(),
    addedBy: readPerson(record.addedBy ?? nested.addedBy),
    source: SOURCES.has(sourceRaw) ? sourceRaw : index === 0 ? 'lead' : 'staff',
  };
}

function readCustomer(value: unknown): TestDriveCustomer {
  const record = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  return {
    firstName: text(record.firstName, 60),
    lastName: text(record.lastName, 60),
    email: text(record.email, 120) || null,
    phone: text(record.phone, 32) || null,
  };
}

function readLicense(value: unknown): TestDriveLicense | null {
  if (!value) return null;
  if (value === true) return { attached: true, uploadedAt: null, url: null, mime: null };
  if (typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  const attached = record.attached === true || Boolean(record.url) || Boolean(record.uploadedAt);
  if (!attached && record.attached !== false) return null;
  return {
    attached,
    uploadedAt: isoOrEmpty(record.uploadedAt) || null,
    url: text(record.url, 500) || null,
    mime: text(record.mime, 80) || null,
  };
}

function readSignature(value: unknown): TestDriveSignature | null {
  if (!value) return null;
  if (typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  const signedAt = isoOrEmpty(record.signedAt) || null;
  const url = text(record.url, 500) || null;
  if (!signedAt && !url) return null;
  return { signedAt, url };
}

function readStatus(value: unknown, signedAt: string | null): AgreementStatus {
  const raw = text(value, 32) as AgreementStatus;
  if (STATUSES.has(raw)) return raw;
  return signedAt ? 'signed' : 'awaiting_signature';
}

export function signingPath(tokenOrUrl: string): string {
  const raw = text(tokenOrUrl, 500);
  if (!raw) return '';
  try {
    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      const url = new URL(raw);
      return url.pathname;
    }
  } catch {
    /* use the raw value */
  }
  if (raw.startsWith('/test-drive/')) return raw;
  return `/test-drive/${encodeURIComponent(raw)}`;
}

export function absoluteSigningUrl(agreement: Pick<TestDriveAgreement, 'signingUrl' | 'signingToken'>, origin = ''): string {
  const path = signingPath(agreement.signingUrl || agreement.signingToken || '');
  if (!path) return '';
  if (agreement.signingUrl.startsWith('http://') || agreement.signingUrl.startsWith('https://')) return agreement.signingUrl;
  return origin ? `${origin.replace(/\/+$/, '')}${path}` : path;
}

export function readAgreement(value: unknown): TestDriveAgreement | null {
  const data = unwrapPayload(value);
  const record =
    data && typeof data === 'object' && 'agreement' in (data as object)
      ? ((data as Record<string, unknown>).agreement as unknown)
      : data;
  if (!record || typeof record !== 'object') return null;
  const row = record as Record<string, unknown>;
  const id = text(row.id ?? row._id, 80);
  if (!id) return null;
  const signedAt = isoOrEmpty(row.signedAt) || readSignature(row.signature)?.signedAt || null;
  const vehicles = Array.isArray(row.vehicles)
    ? row.vehicles.map((item, index) => readVehicle(item, index)).filter((item): item is TestDriveVehicle => Boolean(item))
    : [];
  const signingToken = text(row.signingToken ?? row.token, 200) || null;
  const signingUrl = text(row.signingUrl ?? row.url, 500) || (signingToken ? `/test-drive/${signingToken}` : '');
  return {
    id,
    status: readStatus(row.status, signedAt),
    leadId: text(row.leadId, 80) || null,
    dealId: text(row.dealId, 80) || null,
    customer: readCustomer(row.customer),
    vehicles,
    license: readLicense(row.license),
    signature: readSignature(row.signature) || (signedAt ? { signedAt, url: null } : null),
    signingUrl,
    signingToken,
    agreementText: text(row.agreementText, 8000) || DEFAULT_AGREEMENT_TEXT,
    dealershipName: text(row.dealershipName ?? row.dealership, 80) || 'Action Auto Utah',
    createdAt: isoOrEmpty(row.createdAt) || new Date().toISOString(),
    signedAt,
    attachedToDeal: row.attachedToDeal === true,
  };
}

export function readStartResult(value: unknown): StartAgreementResult | null {
  const data = unwrapPayload(value);
  const agreement = readAgreement(data);
  if (!agreement) return null;
  const reused = Boolean(data && typeof data === 'object' && (data as Record<string, unknown>).reused === true);
  return { agreement, reused };
}

export function readAgreementList(value: unknown): TestDriveAgreement[] {
  const data = unwrapPayload(value);
  const list = Array.isArray(data)
    ? data
    : data && typeof data === 'object' && Array.isArray((data as Record<string, unknown>).agreements)
      ? ((data as Record<string, unknown>).agreements as unknown[])
      : [];
  return list.map(readAgreement).filter((item): item is TestDriveAgreement => Boolean(item));
}

export function readPublicView(value: unknown): PublicTestDriveView | null {
  const data = unwrapPayload(value);
  if (!data || typeof data !== 'object') return null;
  const row = data as Record<string, unknown>;
  const vehicles = Array.isArray(row.vehicles)
    ? row.vehicles.map((item, index) => readVehicle(item, index)).filter((item): item is TestDriveVehicle => Boolean(item))
    : [];
  const signedAt = isoOrEmpty(row.signedAt) || null;
  const first = text(row.customerFirstName, 60);
  const full = text(row.customerName, 120) || first;
  return {
    dealershipName: text(row.dealershipName ?? row.dealership, 80) || 'Action Auto Utah',
    customerFirstName: first || full.split(' ')[0] || '',
    customerName: full,
    status: readStatus(row.status, signedAt),
    agreementText: text(row.agreementText, 8000) || DEFAULT_AGREEMENT_TEXT,
    vehicles,
    licenseAttached: row.licenseAttached === true || Boolean(readLicense(row.license)?.attached),
    signedAt,
  };
}

export function readPublicTestDrive(status: number, body: unknown): PublicTestDriveResult {
  if (status === 404 || status === 410) {
    return { kind: 'expired', message: apiMessage(body, 'This test drive link is no longer available. Ask your salesperson for a new one.') };
  }
  if (status < 200 || status >= 300) {
    return { kind: 'unavailable', message: apiMessage(body, 'We couldn’t open this agreement. Try the link again.') };
  }
  const view = readPublicView(body);
  if (!view) return { kind: 'unavailable', message: 'We couldn’t open this agreement. Try the link again.' };
  if (view.status === 'expired' || view.status === 'cancelled') {
    return { kind: 'expired', message: 'This test drive link is no longer available. Ask your salesperson for a new one.' };
  }
  return { kind: 'ready', view };
}

export function formatAddedAt(iso: string): string {
  if (!iso || iso === new Date(0).toISOString()) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-US', {
    timeZone: STORE_TIME_ZONE,
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function statusLabel(status: AgreementStatus): string {
  if (status === 'signed') return 'Signed';
  if (status === 'expired') return 'Expired';
  if (status === 'cancelled') return 'Cancelled';
  return 'Waiting for signature';
}

export function canAddVehicle(status: AgreementStatus): boolean {
  return status === 'awaiting_signature' || status === 'signed';
}

export function publicTestDrivePath(token: unknown): string {
  return `/api/public/test-drive/${encodeURIComponent(String(token ?? '').trim())}`;
}

export function staffAgreementPath(id: string): string {
  return `${TEST_DRIVE_PREFIX}/${encodeURIComponent(id)}`;
}

export function staffLicensePath(id: string): string {
  return `${staffAgreementPath(id)}/license`;
}

export function staffSignaturePath(id: string): string {
  return `${staffAgreementPath(id)}/signature`;
}

export function leadAgreementsPath(leadId: string): string {
  return `/api/crm/leads/${encodeURIComponent(leadId)}/test-drive-agreements`;
}

export function dealAgreementsPath(dealId: string): string {
  return `/api/crm/deal-desk/deals/${encodeURIComponent(dealId)}/test-drive-agreements`;
}

export function startFromLeadPath(leadId: string): string {
  return `${TEST_DRIVE_PREFIX}/from-lead/${encodeURIComponent(leadId)}`;
}

export function startFromDealPath(dealId: string): string {
  return `${TEST_DRIVE_PREFIX}/from-deal/${encodeURIComponent(dealId)}`;
}

export function addVehiclePath(id: string): string {
  return `${staffAgreementPath(id)}/vehicles`;
}

export function sendLinkPath(id: string): string {
  return `${staffAgreementPath(id)}/send`;
}

export function attachToDealPath(dealId: string): string {
  return `/api/crm/deal-desk/deals/${encodeURIComponent(dealId)}/test-drive-agreement/attach`;
}

export function customerCanSign(view: PublicTestDriveView, hasLicenseFile: boolean, hasSignature: boolean): boolean {
  return view.status === 'awaiting_signature' && (view.licenseAttached || hasLicenseFile) && hasSignature;
}
