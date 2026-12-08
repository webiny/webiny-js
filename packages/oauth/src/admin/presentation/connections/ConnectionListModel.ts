import { makeAutoObservable } from "mobx";
import type { DomainError, Result } from "@webiny/feature/admin";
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
}

/**
 * The state of a Connected apps list, shared by both pages' presenters: the connections, the
 * confirmation before a revoke, and what the last revoke did. After a revoke the list loads again.
 */
export class ConnectionListModel {
    private status: ConnectionListStatus = "loading";
    private connections: Connection[] = [];
    private error: string | null = null;
    private notice: string | null = null;
    private confirmingId: string | null = null;
    private revoking = false;

    constructor(private readonly source: ConnectionListSource) {
        makeAutoObservable<ConnectionListModel, "source">(this, { source: false });
    }

    get vm(): IConnectionListViewModel {
        const confirming = this.findConnection(this.confirmingId);
        return {
            status: this.status,
            rows: this.connections.map(connection => this.source.describeRow(connection)),
            emptyMessage: this.source.emptyMessage,
            error: this.error,
            notice: this.notice,
            confirmation: confirming ? this.source.describeRevoke(confirming) : null,
            revoking: this.revoking
        };
    }

    async load(): Promise<void> {
        this.startLoading();
        const result = await this.source.load();
        if (result.isFail()) {
            this.loadFailed(result.error.message);
            return;
        }
        this.loaded(result.value);
    }

    requestRevoke(id: string): void {
        if (this.revoking || !this.findConnection(id)) {
            return;
        }
        this.confirmingId = id;
        this.error = null;
        this.notice = null;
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
            this.revokeFailed(result.error.message);
            return;
        }
        this.revoked(this.source.describeRevoked(connection, result.value));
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

    private loadFailed(message: string): void {
        this.status = "failed";
        this.error = message;
        this.connections = [];
    }

    private loaded(connections: Connection[]): void {
        this.status = "ready";
        this.connections = connections;
    }

    private revokeFailed(message: string): void {
        this.revoking = false;
        this.confirmingId = null;
        this.error = message;
    }

    private revoked(notice: string): void {
        this.revoking = false;
        this.confirmingId = null;
        this.notice = notice;
    }
}
