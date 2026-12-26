import { describe, expect, it } from "vitest";
import { TenantStorageId } from "~/features/tenancy/TenantStorages/index.js";

describe("TenantStorageId.orMain", () => {
    it("is the main storage when none is declared", () => {
        expect(TenantStorageId.orMain(undefined).toString()).toBe(TenantStorageId.MAIN);
    });

    it("is the declared storage when there is one", () => {
        expect(TenantStorageId.orMain("eu").toString()).toBe("eu");
    });

    it("refuses an empty id", () => {
        expect(() => TenantStorageId.orMain("")).toThrow("A storage's id can't be empty.");
    });
});

describe("TenantStorageId.fromStored", () => {
    it("is the storage the record names", () => {
        expect(TenantStorageId.fromStored("eu").toString()).toBe("eu");
    });

    it.each([undefined, null, ""])("is the main storage when the record names %j", value => {
        expect(TenantStorageId.fromStored(value).isMain()).toBe(true);
    });
});

describe("TenantStorageId.describe", () => {
    it("names the main storage without an id, and any other storage by its id", () => {
        const main = TenantStorageId.orMain(undefined);
        expect(main.isMain()).toBe(true);
        expect(main.describe()).toBe("the main storage");

        const eu = TenantStorageId.from("eu");
        expect(eu.isMain()).toBe(false);
        expect(eu.describe()).toBe('storage "eu"');
    });
});
