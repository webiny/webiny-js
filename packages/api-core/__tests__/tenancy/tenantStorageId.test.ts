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
