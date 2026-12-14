import { Abstraction } from "@webiny/di";

export interface Tenant {
    id: string;
    name: string;
}

export interface ISetTenantOptions {
    /**
     * Where the admin opens after the switch. Defaults to the admin's home page.
     */
    redirectTo?: string;
}

export type TenantChangeCallback = (tenantId: string | null, options: ISetTenantOptions) => void;

export interface ITenantContext {
    getCurrentTenant(): string | null;
    setTenant(tenantId: string | null, options?: ISetTenantOptions): void;
    onTenantChange(callback: TenantChangeCallback): () => void;
}

export const TenantContext = new Abstraction<ITenantContext>("TenantContext");

export namespace TenantContext {
    export type Interface = ITenantContext;
    export type SetTenantOptions = ISetTenantOptions;
    export type ChangeCallback = TenantChangeCallback;
}
