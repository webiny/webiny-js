import { describe, expect, it } from "vitest";
import { Tenant, rootTenantDto } from "~/shared/Tenant.js";
import type { TenantValues } from "~/shared/Tenant.js";

const createTenant = (values: Partial<TenantValues> = {}) =>
    Tenant.from({
        id: "acme",
        values: {
            name: "Acme",
            description: "",
            isInstalled: true,
            status: "enabled",
            extensions: {},
            ...values
        }
    });

describe("Tenant", () => {
    it("can be moved to another storage once it is installed", () => {
        expect(createTenant().isMovable()).toBe(true);
        expect(createTenant({ status: "disabled" }).isMovable()).toBe(true);
        expect(createTenant({ isInstalled: false }).isMovable()).toBe(false);
    });

    it("can't be moved when it is root", () => {
        const root = Tenant.from(rootTenantDto);

        expect(root.isRoot()).toBe(true);
        expect(root.isMovable()).toBe(false);
    });

    it("has the storage its entry names, or none", () => {
        expect(createTenant({ extensions: { storage: "eu" } }).storage).toBe("eu");
        expect(createTenant({ extensions: { storage: "" } }).storage).toBeNull();
        expect(createTenant().storage).toBeNull();
    });
});
