/** One connection in a Connected apps list. */
export interface IConnectionRowViewModel {
    id: string;
    appName: string;
    // Where it returns to, or "Device login".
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
    // Shown when there are no rows.
    emptyMessage: string;
    // Why the list didn't load, or why revoking failed.
    error: string | null;
    // What the last revoke did.
    notice: string | null;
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
