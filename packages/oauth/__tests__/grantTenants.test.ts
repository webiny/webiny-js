import { describe, expect, it } from "vitest";
import { GrantTenants } from "~/api/domain/GrantTenants.js";

describe("GrantTenants", () => {
    it("refuses a grant for no tenant", () => {
        const tenants = GrantTenants.create([]);

        expect(tenants.isFail()).toBe(true);
        expect(tenants.error.code).toBe("OAuth/Tenant/NoneSelected");
    });

    it("keeps the order the user ticked them in, without duplicates", () => {
        const tenants = GrantTenants.create(["acme", "root", "acme"]);

        expect(tenants.value.toArray()).toEqual(["acme", "root"]);
    });

    it("says which tenants it covers, and which of them aren't allowed", () => {
        const tenants = GrantTenants.create(["root", "acme"]).value;

        expect(tenants.includes("acme")).toBe(true);
        expect(tenants.includes("beta")).toBe(false);
        expect(tenants.outside(["root"])).toEqual(["acme"]);
        expect(tenants.outside(["root", "acme", "beta"])).toEqual([]);
    });
});
