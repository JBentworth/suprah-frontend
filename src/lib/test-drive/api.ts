import { apiClient } from '@/lib/api-client';
import {
  addVehiclePath,
  apiMessage,
  attachToDealPath,
  dealAgreementsPath,
  leadAgreementsPath,
  publicTestDrivePath,
  readAgreement,
  readAgreementList,
  readPublicTestDrive,
  readStartResult,
  sendLinkPath,
  staffAgreementPath,
  staffLicensePath,
  staffSignaturePath,
  startFromDealPath,
  startFromLeadPath,
  unwrapPayload,
} from './agreement';
import type { PublicTestDriveResult, StartAgreementResult, TestDriveAgreement } from './types';

export class TestDriveError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

function fail(error: unknown, fallback: string): never {
  const err = error as { response?: { status?: number; data?: unknown }; message?: string };
  const status = err.response?.status ?? 0;
  const message = apiMessage(err.response?.data, err.message || fallback);
  throw new TestDriveError(message, status);
}

async function staffGet<T>(path: string, read: (body: unknown) => T | null, fallback: string): Promise<T> {
  try {
    const res = await apiClient.get(path);
    const parsed = read(res.data);
    if (!parsed) throw new TestDriveError(fallback, res.status);
    return parsed;
  } catch (error) {
    if (error instanceof TestDriveError) throw error;
    fail(error, fallback);
  }
}

async function staffPost<T>(path: string, body: unknown, read: (body: unknown) => T | null, fallback: string): Promise<T> {
  try {
    const res = await apiClient.post(path, body);
    const parsed = read(res.data);
    if (!parsed) throw new TestDriveError(fallback, res.status);
    return parsed;
  } catch (error) {
    if (error instanceof TestDriveError) throw error;
    fail(error, fallback);
  }
}

export const testDriveApi = {
  startFromLead: (leadId: string) =>
    staffPost<StartAgreementResult>(startFromLeadPath(leadId), {}, readStartResult, 'Couldn’t start the test drive.'),
  startFromDeal: (dealId: string) =>
    staffPost<StartAgreementResult>(startFromDealPath(dealId), {}, readStartResult, 'Couldn’t start the test drive.'),
  get: (id: string) => staffGet<TestDriveAgreement>(staffAgreementPath(id), (body) => readAgreement(body), 'Couldn’t load this test drive.'),
  listForLead: (leadId: string) =>
    staffGet<TestDriveAgreement[]>(leadAgreementsPath(leadId), (body) => readAgreementList(body), 'Couldn’t load test drives for this lead.'),
  listForDeal: (dealId: string) =>
    staffGet<TestDriveAgreement[]>(dealAgreementsPath(dealId), (body) => readAgreementList(body), 'Couldn’t load test drives for this deal.'),
  addVehicle: (id: string, vehicle: { vehicleId?: string; stockNumber?: string; vin?: string }) =>
    staffPost<TestDriveAgreement>(addVehiclePath(id), vehicle, (body) => readAgreement(body), 'Couldn’t add that car.'),
  sendLink: (id: string) =>
    staffPost<{ sent: true; url: string }>(sendLinkPath(id), {}, (body) => {
      const data = unwrapPayload(body);
      if (!data || typeof data !== 'object') return { sent: true as const, url: '' };
      const url = typeof (data as { url?: unknown }).url === 'string' ? (data as { url: string }).url : '';
      return { sent: true as const, url };
    }, 'Couldn’t text the signing link.'),
  attachToDeal: (dealId: string, agreementId: string) =>
    staffPost<TestDriveAgreement>(
      attachToDealPath(dealId),
      { agreementId },
      (body) => {
        const parsed = readAgreement(body);
        if (parsed) return { ...parsed, attachedToDeal: true };
        const data = unwrapPayload(body);
        if (data && typeof data === 'object') {
          const nested = readAgreement((data as { agreement?: unknown }).agreement);
          if (nested) return { ...nested, attachedToDeal: true };
        }
        return null;
      },
      'Couldn’t attach the test drive to this deal.',
    ),
};

export async function loadPublicTestDrive(token: string): Promise<PublicTestDriveResult> {
  const clean = String(token ?? '').trim();
  if (!clean || clean.length > 512) {
    return { kind: 'expired', message: 'This test drive link is no longer available. Ask your salesperson for a new one.' };
  }
  try {
    const res = await fetch(publicTestDrivePath(clean), {
      method: 'GET',
      cache: 'no-store',
      credentials: 'omit',
      headers: { Accept: 'application/json' },
    });
    const body = await res.json().catch(() => null);
    return readPublicTestDrive(res.status, body);
  } catch {
    return { kind: 'unavailable', message: 'We couldn’t load this page. Check your connection and try the link again.' };
  }
}

export async function uploadPublicLicense(token: string, file: File): Promise<PublicTestDriveResult> {
  const form = new FormData();
  form.append('file', file);
  try {
    const res = await fetch(`${publicTestDrivePath(token)}/license`, {
      method: 'POST',
      cache: 'no-store',
      credentials: 'omit',
      body: form,
    });
    const body = await res.json().catch(() => null);
    return readPublicTestDrive(res.status, body);
  } catch {
    return { kind: 'unavailable', message: 'We couldn’t upload the license. Check your connection and try again.' };
  }
}

export async function signPublicTestDrive(token: string, signatureDataUrl: string): Promise<PublicTestDriveResult> {
  try {
    const res = await fetch(`${publicTestDrivePath(token)}/sign`, {
      method: 'POST',
      cache: 'no-store',
      credentials: 'omit',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ signatureDataUrl }),
    });
    const body = await res.json().catch(() => null);
    return readPublicTestDrive(res.status, body);
  } catch {
    return { kind: 'unavailable', message: 'We couldn’t save the signature. Check your connection and try again.' };
  }
}

export async function fetchStaffImage(path: string, token: string | null): Promise<string | null> {
  try {
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}${path}`, {
      headers,
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export function licenseImagePath(agreement: TestDriveAgreement): string {
  return agreement.license?.url || staffLicensePath(agreement.id);
}

export function signatureImagePath(agreement: TestDriveAgreement): string {
  return agreement.signature?.url || staffSignaturePath(agreement.id);
}
