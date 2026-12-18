/** One connection in a Connected apps list. */
export interface IConnectionRowViewModel {
    id: string;
    appName: string;
    // The host it returns to, or "Device login".
    returnsTo: string;
    // Who it acts for; `null` on the user's own page.
    user: string | null;
    tenants: string;
    approved: string;
    lastUsed: string;
    expiry: string;
}

/** The confirmation shown before a connection is revoked. */
export interface IRevokeConfirmationViewModel {
    title: string;
    description: string;
    confirmLabel: string;
}

export type ConnectionListStatus = "loading" | "ready" | "failed";

export interface IConnectionListViewModel {
    status: ConnectionListStatus;
    rows: IConnectionRowViewModel[];
    // Whether the rows belong to several users, so the list shows who each one acts for.
    showUser: boolean;
    // Shown when there are no rows.
    emptyMessage: string;
    // Set while the person is confirming a revoke.
    confirmation: IRevokeConfirmationViewModel | null;
    revoking: boolean;
}

/** What a Connected apps list offers: revoking a connection, after a confirmation. */
export interface IConnectionListPresenter {
    readonly vm: IConnectionListViewModel;
    requestRevoke(id: string): void;
    confirmRevoke(): Promise<void>;
    cancelRevoke(): void;
}
