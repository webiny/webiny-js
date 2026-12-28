import { createAbstraction } from "@webiny/feature/api";

export interface ITenantLogin {
    userId: string;
    email: string;
    tenant: string;
}

export interface IListTenantLoginsParams {
    tenants: string[];
    /** The `next` of the page before, or `null` for the first page. */
    after: string | null;
    limit: number;
}

export interface ITenantLoginsPage {
    logins: ITenantLogin[];
    /** `null` after the last page. */
    next: string | null;
}

export interface IListTenantLoginsStorageOperation {
    execute(params: IListTenantLoginsParams): Promise<ITenantLoginsPage>;
}

/**
 * The logins of the given tenants' users, across tenants by design. A credential has no tenant, so
 * its user tells whose it is; one whose user is in none of the tenants is left out.
 */
export const ListTenantLoginsStorageOperation =
    createAbstraction<IListTenantLoginsStorageOperation>(
        "SelfHostedAuth/Credential/ListTenantLoginsStorageOperation"
    );

export namespace ListTenantLoginsStorageOperation {
    export type Interface = IListTenantLoginsStorageOperation;
    export type Params = IListTenantLoginsParams;
    export type Login = ITenantLogin;
    export type Page = ITenantLoginsPage;
}
