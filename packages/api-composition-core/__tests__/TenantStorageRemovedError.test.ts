import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { TenantStorageRemovedError } from "~/index.js";

describe("TenantStorageRemovedError", () => {
    it("says how to remove a storage, whether the change is applied by a restart or a deploy", () => {
        const error = new TenantStorageRemovedError(["eu"]);

        expect(error.storages).toEqual(["eu"]);
        expect(error.message).toBe(
            "Storage `eu` was removed but not retired. Tenants may still run on it. Declare it again with `retired` set, apply that change, and remove it only once no tenant runs there."
        );
    });

    it("names every removed storage", () => {
        const error = new TenantStorageRemovedError(["eu", "us"]);

        expect(error.message).toBe(
            "Storages `eu`, `us` were removed but not retired. Tenants may still run on them. Declare them again with `retired` set, apply that change, and remove them only once no tenant runs there."
        );
    });
});
