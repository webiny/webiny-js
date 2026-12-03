import { createAbstraction } from "@webiny/feature/admin";

export interface ITenantSwitcherTenant {
    id: string;
    name: string;
    /**
     * URL of the tenant's logo, or `null` when it has none.
     */
    logo: string | null;
    /**
     * Up to two letters, shown in place of a missing logo.
     */
    initials: string;
    /**
     * Root shows the admin's own logo and title rather than a tenant logo.
     */
    isRoot: boolean;
}

export interface ITenantSwitcherViewModel {
    /**
     * The tenant the admin is open in, or `null` until it loads.
     */
    current: ITenantSwitcherTenant | null;
    tenants: ITenantSwitcherTenant[];
    canSwitch: boolean;
    /**
     * The menu shows a search field: the source takes a search, and there are more tenants than the
     * menu lists in full.
     */
    showSearch: boolean;
    search: string;
    loading: boolean;
    /**
     * The short list has no tenants besides Root and the current one, so the menu says to search.
     */
    showSearchHint: boolean;
}

export interface ITenantSwitcherPresenter {
    readonly vm: ITenantSwitcherViewModel;
    /**
     * Loads the current tenant and the tenants to switch to. Safe to call from every component that
     * shows the switcher: it loads once.
     */
    init(): Promise<void>;
    setSearch(search: string): void;
    switchTo(tenantId: string): void;
}

export const TenantSwitcherPresenter =
    createAbstraction<ITenantSwitcherPresenter>("TenantSwitcherPresenter");

export namespace TenantSwitcherPresenter {
    export type Interface = ITenantSwitcherPresenter;
    export type ViewModel = ITenantSwitcherViewModel;
    export type Tenant = ITenantSwitcherTenant;
}
