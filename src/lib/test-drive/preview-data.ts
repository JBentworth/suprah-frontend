import { DEFAULT_AGREEMENT_TEXT } from './agreement';
import type { PublicTestDriveView, TestDriveAgreement } from './types';

const LICENSE_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400">
  <rect width="640" height="400" rx="24" fill="#1e3a5f"/>
  <rect x="24" y="24" width="592" height="352" rx="16" fill="#f8fafc"/>
  <text x="48" y="72" font-family="Arial" font-size="22" fill="#1e3a5f">UTAH DRIVER LICENSE</text>
  <rect x="48" y="100" width="140" height="180" rx="8" fill="#cbd5e1"/>
  <text x="212" y="140" font-family="Arial" font-size="20" fill="#0f172a">MARIA SANTOS</text>
  <text x="212" y="176" font-family="Arial" font-size="16" fill="#334155">DOB 04/12/1991</text>
  <text x="212" y="208" font-family="Arial" font-size="16" fill="#334155">LIC D1234567</text>
  <text x="212" y="240" font-family="Arial" font-size="16" fill="#334155">EXP 04/12/2029</text>
  <text x="48" y="340" font-family="Arial" font-size="14" fill="#64748b">Sample for preview only</text>
</svg>
`)}`;

const SIGNATURE_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="480" height="160" viewBox="0 0 480 160">
  <rect width="480" height="160" fill="#fff"/>
  <path d="M40 100 C 80 40, 120 140, 170 80 S 250 40, 300 90 S 380 130, 440 70" fill="none" stroke="#0f172a" stroke-width="4" stroke-linecap="round"/>
</svg>
`)}`;

export const PREVIEW_LICENSE_URL = LICENSE_SVG;
export const PREVIEW_SIGNATURE_URL = SIGNATURE_SVG;

export const PREVIEW_AGREEMENT: TestDriveAgreement = {
  id: 'td-preview-1',
  status: 'awaiting_signature',
  leadId: 'lead-preview-1',
  dealId: 'deal-preview-1',
  customer: {
    firstName: 'Maria',
    lastName: 'Santos',
    email: 'maria.santos@example.com',
    phone: '8015550148',
  },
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
      photoUrl: null,
      addedAt: '2026-12-21T18:12:00.000Z',
      addedBy: { name: 'Jason Berry' },
      source: 'lead',
    },
  ],
  license: null,
  signature: null,
  signingUrl: '/test-drive/preview-token',
  signingToken: 'preview-token',
  agreementText: DEFAULT_AGREEMENT_TEXT,
  dealershipName: 'Action Auto Utah',
  createdAt: '2026-12-21T18:12:00.000Z',
  signedAt: null,
  attachedToDeal: false,
};

export const PREVIEW_SIGNED_AGREEMENT: TestDriveAgreement = {
  ...PREVIEW_AGREEMENT,
  status: 'signed',
  signedAt: '2026-12-21T18:28:00.000Z',
  license: {
    attached: true,
    uploadedAt: '2026-12-21T18:26:00.000Z',
    url: LICENSE_SVG,
    mime: 'image/svg+xml',
  },
  signature: {
    signedAt: '2026-12-21T18:28:00.000Z',
    url: SIGNATURE_SVG,
  },
  vehicles: [
    PREVIEW_AGREEMENT.vehicles[0],
    {
      id: 'car-2',
      vehicleId: 'veh-2',
      year: 2021,
      make: 'Honda',
      model: 'CR-V',
      trim: 'EX',
      stockNumber: 'A21902',
      vin: '2HKRW2H85MH654321',
      photoUrl: null,
      addedAt: '2026-12-21T19:05:00.000Z',
      addedBy: { name: 'Jason Berry' },
      source: 'staff',
    },
  ],
};

export const PREVIEW_PUBLIC_VIEW: PublicTestDriveView = {
  dealershipName: 'Action Auto Utah',
  customerFirstName: 'Maria',
  customerName: 'Maria Santos',
  status: 'awaiting_signature',
  agreementText: DEFAULT_AGREEMENT_TEXT,
  vehicles: PREVIEW_AGREEMENT.vehicles,
  licenseAttached: false,
  signedAt: null,
};

export const PREVIEW_INVENTORY = [
  { id: 'veh-2', year: 2021, make: 'Honda', model: 'CR-V', trim: 'EX', stockNumber: 'A21902', vin: '2HKRW2H85MH654321' },
  { id: 'veh-3', year: 2023, make: 'Subaru', model: 'Outback', trim: 'Limited', stockNumber: 'A23011', vin: '4S4BTANC5P3123456' },
  { id: 'veh-4', year: 2020, make: 'Ford', model: 'F-150', trim: 'XLT', stockNumber: 'A20877', vin: '1FTEW1EP5LFA12345' },
];
