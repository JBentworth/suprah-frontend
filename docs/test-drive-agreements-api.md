# Test drive agreements — frontend API contract

The frontend in this branch is built against the contract below. A matching
backend is being built in parallel. Every JSON body uses the usual Suprah
envelope `{ success, statusCode, data, message }` unless noted. Staff calls
send the same `Authorization: Bearer` token as the rest of the CRM. Public
calls send no token; the path token is the secret.

Times are ISO-8601. The UI displays them in America/Denver.

## Shared shapes

```ts
type AgreementStatus = 'awaiting_signature' | 'signed' | 'expired' | 'cancelled';

interface TestDriveVehicle {
  id: string;                 // row id on the agreement
  vehicleId: string | null;   // inventory id when known
  year: number | null;
  make: string;
  model: string;
  trim: string | null;
  stockNumber: string | null;
  vin: string | null;
  photoUrl: string | null;
  addedAt: string;            // when this car was put on the agreement
  addedBy: { id?: string; name: string } | null;
  source: 'lead' | 'deal' | 'staff';
}

interface TestDriveCustomer {
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
}

interface TestDriveLicense {
  attached: boolean;
  uploadedAt: string | null;
  url: string | null;         // staff-only image URL when the API can send one
  mime: string | null;
}

interface TestDriveSignature {
  signedAt: string | null;
  url: string | null;         // staff-only signature image URL
}

interface TestDriveAgreement {
  id: string;
  status: AgreementStatus;
  leadId: string | null;
  dealId: string | null;
  customer: TestDriveCustomer;
  vehicles: TestDriveVehicle[];
  license: TestDriveLicense | null;
  signature: TestDriveSignature | null;
  signingUrl: string;         // absolute or site-relative /test-drive/<token>
  signingToken?: string;      // staff only; omitted on public payloads
  agreementText: string;
  dealershipName: string;
  createdAt: string;
  signedAt: string | null;
  attachedToDeal: boolean;    // true after the packet is copied onto the deal
}
```

`vehicles[0]` is the car the customer came in on (from the lead, or from the
deal when started there). Later cars are appended. Adding a car after signing
does **not** change `status` and does **not** ask the customer to sign again.

## Staff

### Start from a lead

`POST /api/crm/test-drive-agreements/from-lead/:leadId`

Body: `{}` (empty object is fine).

The server copies the lead's customer and the car on the lead onto a new
agreement. If this lead already has an agreement that is `awaiting_signature`
or `signed`, return that one with `reused: true` and do not create another.

`data`:

```ts
{ agreement: TestDriveAgreement; reused: boolean }
```

Errors:

- `400` `{ message }` when the lead has no customer name, or no car to attach
- `404` when the lead is missing, or when this feature is not on the server yet

### Start from a Deal Desk deal

`POST /api/crm/test-drive-agreements/from-deal/:dealId`

Body: `{}`.

Same reuse rule, keyed by the deal (and by `deal.customer.leadId` when that
lead already has an agreement). Attach the deal's customer and vehicle.

`data`: `{ agreement: TestDriveAgreement; reused: boolean }`

### Read one agreement

`GET /api/crm/test-drive-agreements/:id`

`data`: `{ agreement: TestDriveAgreement }`

### Agreements for a lead

`GET /api/crm/leads/:leadId/test-drive-agreements`

`data`: `{ agreements: TestDriveAgreement[] }` newest first.

### Agreements for a deal

`GET /api/crm/deal-desk/deals/:dealId/test-drive-agreements`

`data`: `{ agreements: TestDriveAgreement[] }` newest first.

Also return an agreement that belongs to the deal's lead even if `dealId` was
not set when it was started, so Deal Desk can show a test drive that began on
the lead.

### Add a car (no new signature)

`POST /api/crm/test-drive-agreements/:id/vehicles`

Body, one of:

```ts
{ vehicleId: string }
{ stockNumber: string }
{ vin: string }
```

`data`: `{ agreement: TestDriveAgreement }`

- `409` `{ message }` when that car is already on the agreement
- `400` `{ message }` when the car cannot be found in inventory
- Allowed while `awaiting_signature` **and** after `signed`

### Text the signing link (optional)

`POST /api/crm/test-drive-agreements/:id/send`

Body: `{}` or `{ channel: 'sms' }`

`data`: `{ sent: true; url: string }`

- `400` when there is no phone or the customer opted out of texts
- The staff UI still works without this route: copy link, QR, or open on this device

### License and signature images (staff)

`GET /api/crm/test-drive-agreements/:id/license`
`GET /api/crm/test-drive-agreements/:id/signature`

Authenticated image responses (`image/jpeg`, `image/png`, or `image/webp`).
`404` when that file is not on the agreement yet.

If `license.url` / `signature.url` are already on the agreement payload, the
UI uses those URLs (with the staff token) and does not need a second lookup.

### Attach the signed packet to a deal

`POST /api/crm/deal-desk/deals/:dealId/test-drive-agreement/attach`

Body: `{ agreementId: string }`

Copies the signed agreement and the driver's license onto the deal as
documents (`kind: 'test_drive_agreement'` and `kind: 'drivers_license'`).
If a driver's license is already on the deal, leave that file and still
attach the agreement.

`data`: `{ deal: DealDetail; agreement: TestDriveAgreement }`

- `400` when the agreement is not signed yet
- Idempotent: a second call returns the same deal with `attachedToDeal: true`

## Public (customer signing link)

Customer page: `/test-drive/:token`

### Load the agreement

`GET /api/public/test-drive/:token`

No auth. `404` when the token is bad or expired.

`data`:

```ts
{
  dealershipName: string;
  customerFirstName: string;
  customerName: string;
  status: AgreementStatus;
  agreementText: string;
  vehicles: Array<Pick<TestDriveVehicle, 'id' | 'year' | 'make' | 'model' | 'trim' | 'stockNumber' | 'vin' | 'photoUrl' | 'addedAt' | 'source'>>;
  licenseAttached: boolean;
  signedAt: string | null;
}
```

Do not send staff ids, lead ids, deal ids, phone, email, or the license image
on this public payload.

### Attach the license

`POST /api/public/test-drive/:token/license`

`multipart/form-data` with field `file` (JPEG, PNG, WEBP, or HEIC, max 15 MB).

`data`: the same public view as GET, with `licenseAttached: true`.

Allowed only while `status` is `awaiting_signature`. Replacing a photo before
signing is allowed.

### Sign

`POST /api/public/test-drive/:token/sign`

```ts
{ signatureDataUrl: string }  // PNG data URL from the signature pad
```

Requires `licenseAttached: true`. Sets `status` to `signed`.

`data`: the same public view as GET, with `status: 'signed'` and `signedAt`.

- `400` `{ message }` when the license is missing or the signature is empty
- `409` when the agreement is already signed (return the signed public view)

## Frontend routes

| Who | Path |
| --- | --- |
| Staff agreement (start result, add a car, signing link) | `/crm/test-drives/:id` |
| Customer signing | `/test-drive/:token` |
| Screenshot preview with mocked data | `/test-drive-preview?scene=staff\|sign\|cars\|desk` |

## What the UI does with this contract

1. Lead details: **Test drive** starts or reopens the agreement and opens the staff page. The car and customer are already on it.
2. Staff page: QR / copy / open the signing link; list every car with `addedAt`; add another car from inventory without a new signature.
3. Customer page: show the agreement and cars, attach or photograph the license, sign. Nothing else to fill in.
4. Deal Desk: show the signed agreement and license, view them, attach them to the deal.
