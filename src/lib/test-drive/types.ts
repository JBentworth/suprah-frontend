export type AgreementStatus = 'awaiting_signature' | 'signed' | 'expired' | 'cancelled';

export type VehicleSource = 'lead' | 'deal' | 'staff';

export interface TestDrivePerson {
  id?: string;
  name: string;
}

export interface TestDriveVehicle {
  id: string;
  vehicleId: string | null;
  year: number | null;
  make: string;
  model: string;
  trim: string | null;
  stockNumber: string | null;
  vin: string | null;
  photoUrl: string | null;
  addedAt: string;
  addedBy: TestDrivePerson | null;
  source: VehicleSource;
}

export interface TestDriveCustomer {
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
}

export interface TestDriveLicense {
  attached: boolean;
  uploadedAt: string | null;
  url: string | null;
  mime: string | null;
}

export interface TestDriveSignature {
  signedAt: string | null;
  url: string | null;
}

export interface TestDriveAgreement {
  id: string;
  status: AgreementStatus;
  leadId: string | null;
  dealId: string | null;
  customer: TestDriveCustomer;
  vehicles: TestDriveVehicle[];
  license: TestDriveLicense | null;
  signature: TestDriveSignature | null;
  signingUrl: string;
  signingToken: string | null;
  agreementText: string;
  dealershipName: string;
  createdAt: string;
  signedAt: string | null;
  attachedToDeal: boolean;
}

export interface PublicTestDriveView {
  dealershipName: string;
  customerFirstName: string;
  customerName: string;
  status: AgreementStatus;
  agreementText: string;
  vehicles: TestDriveVehicle[];
  licenseAttached: boolean;
  signedAt: string | null;
}

export type PublicTestDriveResult =
  | { kind: 'ready'; view: PublicTestDriveView }
  | { kind: 'expired'; message: string }
  | { kind: 'unavailable'; message: string };

export interface StartAgreementResult {
  agreement: TestDriveAgreement;
  reused: boolean;
}
