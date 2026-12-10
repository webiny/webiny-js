import { makeAutoObservable } from "mobx";
import type { DomainError, Result } from "@webiny/feature/admin";
import type { Notifications } from "@webiny/app-admin/features/notifications/abstractions.js";
import type { Connection } from "~/admin/domain/Connection.js";
import type { ConnectionRevocationDto } from "~/admin/domain/types.js";
import type { IConnectionListViewModel } from "./abstractions.js";
import type { IConnectionRowViewModel } from "./abstractions.js";
import type { IRevokeConfirmationViewModel } from "./abstractions.js";
import type { ConnectionListStatus } from "./abstractions.js";

/** What differs between the user's own list and a tenant's: where the rows come from, and the copy. */
export interface ConnectionListSource {
    load(): Promise<Result<Connection[], DomainError>>;
    revoke(id: string): Promise<Result<ConnectionRevocationDto, DomainError>>;
    describeRow(connection: Connection): IConnectionRowViewModel;
    describeRevoke(connection: Connection): IRevokeConfirmationViewModel;
    describeRevoked(connection: Connection, revocation: ConnectionRevocationDto): string;
    readonly emptyMessage: string;
    // Whether the rows belong to several users.
    readonly showsUser: boolean;
}

/**
 * The state of a Connected apps list, shared by both pages' presenters: the connections and the
 * confirmation before a revoke. What a revoke did, and why loading or revoking failed, are shown as
 * toasts. After a revoke the list loads again.
 */
export class ConnectionListModel {
    private status: ConnectionListStatus = "loading";
    private connections: Connection[] = [];
    private confirmingId: string | null = null;
    private revoking = false;

    constructor(
        private readonly source: ConnectionListSource,
        private readonly notifications: Notifications.Interface
    ) {
        makeAutoObservable<ConnectionListModel, "source" | "notifications">(this, {
            source: false,
            notifications: false
        });
    }

    get vm(): IConnectionListViewModel {
        const confirming = this.findConnection(this.confirmingId);
        return {
            status: this.status,
            rows: this.connections.map(connection => this.source.describeRow(connection)),
            showUser: this.source.showsUser,
            emptyMessage: this.source.emptyMessage,
            confirmation: confirming ? this.source.describeRevoke(confirming) : null,
            revoking: this.revoking
        };
    }

    async load(): Promise<void> {
        this.startLoading();
        const result = await this.source.load();
        if (result.isFail()) {
            this.loadFailed();
            this.notifications.error({ title: result.error.message });
            return;
        }
        this.loaded(result.value);
    }

    requestRevoke(id: string): void {
        if (this.revoking || !this.findConnection(id)) {
            return;
        }
        this.confirmingId = id;
    }

    cancelRevoke(): void {
        if (this.revoking) {
            return;
        }
        this.confirmingId = null;
    }

    async confirmRevoke(): Promise<void> {
        const connection = this.findConnection(this.confirmingId);
        if (!connection || this.revoking) {
            return;
        }

        this.revoking = true;
        const result = await this.source.revoke(connection.id);
        if (result.isFail()) {
            this.revokeFailed();
            this.notifications.error({ title: result.error.message });
            return;
        }
        this.revoked();
        this.notifications.success({
            title: this.source.describeRevoked(connection, result.value)
        });
        await this.load();
    }

    private findConnection(id: string | null): Connection | null {
        if (!id) {
            return null;
        }
        return this.connections.find(connection => connection.id === id) ?? null;
    }

    private startLoading(): void {
        this.status = "loading";
    }

    private loadFailed(): void {
        this.status = "failed";
        this.connections = [];
    }

    private loaded(connections: Connection[]): void {
        this.status = "ready";
        this.connections = connections;
    }

    private revokeFailed(): void {
        this.revoking = false;
        this.confirmingId = null;
    }

    private revoked(): void {
        this.revoking = false;
        this.confirmingId = null;
    }
}
