import { createAbstraction } from "@webiny/feature/api";
import type { TenantScope } from "@webiny/api-core/exports/api/tenancy.js";

/**
 * Every Tenant Manager entry, at every level, lives in root's CMS: root is the catalog of tenants.
 * Use cases check the caller's access in the caller's own scope first, then read and write the
 * entries here, in root's scope, without authorization: a sub-tenant's admin holds no
 * permissions in root.
 */
export interface IRootTenantCms {
    run<T>(cb: (scope: TenantScope.Interface) => Promise<T>): Promise<T>;
}

export const RootTenantCms = createAbstraction<IRootTenantCms>("TenantManager/RootTenantCms");

export namespace RootTenantCms {
    export type Interface = IRootTenantCms;
    export type Scope = TenantScope.Interface;
}
