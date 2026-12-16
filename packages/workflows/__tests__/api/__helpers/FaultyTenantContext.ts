import type { Container } from "@webiny/feature/api";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";

export type TenantFaultMode = "none" | "missing" | "throws";

export interface TenantFault {
    mode: TenantFaultMode;
}

export const tenantFault: TenantFault = { mode: "none" };

export const resetTenantFault = (): void => {
    tenantFault.mode = "none";
};

class FaultyTenantContext implements TenantContext.Interface {
    public constructor(private decoratee: TenantContext.Interface) {}

    public getTenant(): Tenant {
        if (tenantFault.mode === "throws") {
            throw new Error("The tenant could not be read.");
        }
        if (tenantFault.mode === "missing") {
            return null as unknown as Tenant;
        }
        return this.decoratee.getTenant();
    }

    public setTenant(tenant: Tenant): void {
        this.decoratee.setTenant(tenant);
    }

    public withRootTenant: TenantContext.Interface["withRootTenant"] = cb => {
        return this.decoratee.withRootTenant(cb);
    };

    public withEachTenant: TenantContext.Interface["withEachTenant"] = (tenants, cb) => {
        return this.decoratee.withEachTenant(tenants, cb);
    };

    public withTenant: TenantContext.Interface["withTenant"] = (tenant, cb) => {
        return this.decoratee.withTenant(tenant, cb);
    };
}

export const registerFaultyTenantContext = (container: Container): void => {
    const real = container.resolve(TenantContext);
    container.registerInstance(TenantContext, new FaultyTenantContext(real));
};
