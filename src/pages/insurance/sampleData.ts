/**
 * Static sample records shown on the list pages, after any real ones.
 * Display only: never saved, sent to the backend or offered in forms.
 */
import type { CodeRecord } from "./CodeMasterPage";
import type { InsuranceRecord, InsuranceStatus } from "./insuranceData";
import { emptyVehicleForm, type VehicleFormValues, type VehicleRecord } from "./vehicle-master/vehicleData";

const SAMPLE_PREFIX = "sample-";
export const isSample = (id: string) => id.startsWith(SAMPLE_PREFIX);
export const SAMPLE_MESSAGE = "This is a sample record. It cannot be edited or deleted.";

// Old timestamps keep the samples below real records in the date-sorted lists.
const SAMPLE_DATE = "2024-01-01T00:00:00.000Z";

// ─── Vehicle Master ─────────────────────────────────────────────────────────

const vehicle = (n: number, values: Partial<VehicleFormValues>): VehicleRecord => ({
  ...emptyVehicleForm(),
  ...values,
  id: `${SAMPLE_PREFIX}vehicle-${n}`,
  vehicleId: `SAMPLE-00${n}`,
  createdAt: SAMPLE_DATE,
  updatedAt: SAMPLE_DATE,
});

export const SAMPLE_VEHICLES: VehicleRecord[] = [
  vehicle(1, {
    vehicleNumber: "TN 00 AA 0001", vehicleType: "Car", vehicleCategory: "Private",
    make: "Maruti Suzuki", model: "Swift", manufacturingYear: "2022", fuelType: "Petrol",
    registrationDate: "2022-03-15", chassisNumber: "SAMPLECHASSIS001", engineNumber: "SAMPLEENGINE001",
    ownerName: "Sample Owner One", mobile: "9000000001", insuranceCompany: "New India Assurance",
    policyNumber: "SAMPLE-POL-001", policyStartDate: "2026-04-01", policyExpiryDate: "2027-03-31",
  }),
  vehicle(2, {
    vehicleNumber: "TN 00 BB 0002", vehicleType: "Truck", vehicleCategory: "Commercial",
    make: "Tata", model: "407", manufacturingYear: "2021", fuelType: "Diesel",
    registrationDate: "2021-07-20", chassisNumber: "SAMPLECHASSIS002", engineNumber: "SAMPLEENGINE002",
    ownerName: "Sample Owner Two", mobile: "9000000002", insuranceCompany: "United India Insurance",
    policyNumber: "SAMPLE-POL-002", policyStartDate: "2026-08-10", policyExpiryDate: "2027-08-09",
  }),
  vehicle(3, {
    vehicleNumber: "TN 00 CC 0003", vehicleType: "Bike", vehicleCategory: "Private",
    make: "Honda", model: "Shine", manufacturingYear: "2020", fuelType: "Petrol", status: "Inactive",
    registrationDate: "2020-01-10", chassisNumber: "SAMPLECHASSIS003", engineNumber: "SAMPLEENGINE003",
    ownerName: "Sample Owner Three", mobile: "9000000003", insuranceCompany: "Oriental Insurance",
    policyNumber: "SAMPLE-POL-003", policyStartDate: "2025-06-01", policyExpiryDate: "2026-05-31",
  }),
];

// ─── Coverage Management ────────────────────────────────────────────────────

const insurance = (
  n: number,
  item: string,
  coverageCategory: string,
  status: InsuranceStatus,
  details: [label: string, value: string][],
): InsuranceRecord => ({
  id: `${SAMPLE_PREFIX}insurance-${n}`,
  item,
  coverageCategory,
  status,
  fields: details.map(([label, value], i) => ({ key: `sample${i}`, label, type: "text", value })),
  proposerName: "",
  policyNo: "",
  startDate: "",
  endDate: "",
  claimNo: "",
  createdAt: SAMPLE_DATE,
  updatedAt: SAMPLE_DATE,
});

export const SAMPLE_INSURANCE: InsuranceRecord[] = [
  {
    ...insurance(1, "Vehicle", "Fitness Certificate", "Active", [
      ["Fitness Certificate No", "SAMPLE-FC-001"],
      ["Issued By", "RTO"],
    ]),
    vehicleNumber: SAMPLE_VEHICLES[0].vehicleNumber,
  },
  insurance(2, "Machine", "Warranty", "Pending", [
    ["Warranty No", "SAMPLE-WAR-002"],
    ["Vendor", "Sample Vendor"],
  ]),
  insurance(3, "Company", "Inspection Certificate", "Inactive", [
    ["Inspection Certificate No", "SAMPLE-INS-003"],
  ]),
];

// ─── Coverage Category Master ───────────────────────────────────────────────

const code = (kind: string, n: number, name: string, value: string, categoryId?: string): CodeRecord => ({
  id: `${SAMPLE_PREFIX}${kind}-${n}`,
  name,
  code: value,
  status: "Active",
  categoryId,
});

export const SAMPLE_COVERAGE_CATEGORIES: CodeRecord[] = [
  code("category", 1, "Insurance Policy", "SMP-IP"),
  code("category", 2, "Annual Maintenance Contract", "SMP-AMC"),
  code("category", 3, "Pollution Certificate", "SMP-PUC"),
];

// ─── Coverage Master ────────────────────────────────────────────────────────

export const SAMPLE_COVERAGES: CodeRecord[] = [
  code("coverage", 1, "Property", "SMP-COM", SAMPLE_COVERAGE_CATEGORIES[0].id),
  code("coverage", 2, "Machine", "SMP-MAC", SAMPLE_COVERAGE_CATEGORIES[1].id),
  code("coverage", 3, "Vehicle", "SMP-VEH", SAMPLE_COVERAGE_CATEGORIES[2].id),
];
