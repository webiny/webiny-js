import { createAbstraction } from "@webiny/feature/admin";
import type { IConnectionListPresenter } from "~/admin/presentation/connections/abstractions.js";
import type { IConnectionListViewModel } from "~/admin/presentation/connections/abstractions.js";

/** An address apps connect to, with a button to copy it. */
export interface IConnectionEndpointViewModel {
    name: string;
    url: string;
}

export interface IConnectedAppsViewModel extends IConnectionListViewModel {
    // Empty when no feature serves one, such as MCP while it's off.
    endpoints: IConnectionEndpointViewModel[];
}

/** The signed-in user's Connected apps page: their own connections, in every tenant. */
export interface IConnectedAppsPresenter extends IConnectionListPresenter {
    readonly vm: IConnectedAppsViewModel;
    init(): Promise<void>;
}

export const ConnectedAppsPresenter = createAbstraction<IConnectedAppsPresenter>(
    "OAuth/ConnectedAppsPresenter"
);

export namespace ConnectedAppsPresenter {
    export type Interface = IConnectedAppsPresenter;
    export type ViewModel = IConnectedAppsViewModel;
}
