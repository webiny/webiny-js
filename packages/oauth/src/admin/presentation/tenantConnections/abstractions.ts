import { createAbstraction } from "@webiny/feature/admin";
import type { IConnectionListPresenter } from "~/admin/presentation/connections/abstractions.js";
import type { IConnectionListViewModel } from "~/admin/presentation/connections/abstractions.js";

export type ITenantConnectionsViewModel = IConnectionListViewModel;

/**
 * Settings' Connected apps page: every user's connections covering the tenant Admin is in.
 * Revoking takes only this tenant off a connection.
 */
export interface ITenantConnectionsPresenter extends IConnectionListPresenter {
    readonly vm: ITenantConnectionsViewModel;
    init(): Promise<void>;
}

export const TenantConnectionsPresenter = createAbstraction<ITenantConnectionsPresenter>(
    "OAuth/TenantConnectionsPresenter"
);

export namespace TenantConnectionsPresenter {
    export type Interface = ITenantConnectionsPresenter;
    export type ViewModel = ITenantConnectionsViewModel;
}
