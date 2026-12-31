import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  STORAGE_KEY, addProperty, deleteProperty, emptyPropertyForm, getProperties, recordToForm,
  saveProperties, updateProperty, validateProperty,
} from "../../src/pages/insurance/property-master/propertyData";

vi.mock("../../src/services/modules/insurance", () => ({
  insuranceService: { list: () => Promise.resolve([]) },
}));

const newForm = () => ({
  ...emptyPropertyForm(),
  propertyName: "Test Plot", propertyType: "Land", propertyCategory: "Owned", propertyUsage: "Storage",
  addressLine1: "1 Test Road", state: "Tamil Nadu", city: "Salem", postalCode: "636001",
  ownershipType: "Owned", ownerName: "Tester", landArea: "10", areaUnit: "Cent",
});

beforeEach(() => localStorage.clear());

describe("property storage", () => {
  it("seeds five valid samples once", () => {
    const seeded = getProperties();
    expect(seeded).toHaveLength(5);
    seeded.forEach((p) => expect(validateProperty(recordToForm(p))).toEqual({}));
  });

  it("adds, updates and deletes without reseeding or reusing IDs", () => {
    getProperties();
    const added = addProperty(newForm());
    expect(added.propertyId).toBe("PROP-0006");
    updateProperty(added.propertyId, { ...newForm(), propertyName: "Renamed" });
    expect(getProperties().find((p) => p.propertyId === added.propertyId)?.propertyName).toBe("Renamed");
    deleteProperty(added.propertyId);
    expect(addProperty(newForm()).propertyId).toBe("PROP-0007");
    getProperties().forEach((p) => deleteProperty(p.propertyId));
    expect(getProperties()).toEqual([]);
  });

  it("refuses duplicate IDs and never overwrites unreadable data", () => {
    const [first] = getProperties();
    expect(() => saveProperties([first, first])).toThrow(/Duplicate/);
    localStorage.setItem(STORAGE_KEY, "{broken");
    expect(() => addProperty(newForm())).toThrow(/not readable/);
    expect(localStorage.getItem(STORAGE_KEY)).toBe("{broken");
  });

  it("saves only the fields of the chosen ownership type", () => {
    const added = addProperty({
      ...newForm(), ownershipType: "Leased", monthlyRent: "500", purchaseValue: "900",
    });
    expect(added.monthlyRent).toBe("500");
    expect(added.purchaseValue).toBe("");
  });
});

describe("property validation", () => {
  it("reports required and badly formed values", () => {
    expect(Object.keys(validateProperty(emptyPropertyForm()))).toEqual(
      expect.arrayContaining(["propertyName", "ownershipType", "ownerName", "postalCode", "landArea", "areaUnit"]),
    );
    const errors = validateProperty({
      ...newForm(), ownershipType: "Rented", landArea: "0", ownerEmail: "a@b", ownerContact: "12",
      leaseStartDate: "2026-05-01", leaseEndDate: "2026-04-01",
    });
    expect(Object.keys(errors).sort()).toEqual(["landArea", "leaseEndDate", "ownerContact", "ownerEmail"]);
  });
});
