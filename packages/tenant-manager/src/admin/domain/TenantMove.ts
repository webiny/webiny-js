import type { TenantMoveRecord } from "~/shared/TenantMoveRecord.js";

/* What the tenants list needs to know about a move. */
export type TenantMoveSummary = Pick<
    TenantMoveRecord,
    | "id"
    | "tenantId"
    | "source"
    | "target"
    | "status"
    | "startedOn"
    | "requestedOn"
    | "switchedOn"
    | "error"
>;

/* A tenant's latest move to another storage, as far as the admin knows. */
export class TenantMove {
    private constructor(private readonly record: TenantMoveSummary) {}

    static from(record: TenantMoveSummary): TenantMove {
        return new TenantMove(record);
    }

    get id(): string {
        return this.record.id;
    }

    get tenantId(): string {
        return this.record.tenantId;
    }

    get source(): string {
        return this.record.source;
    }

    get target(): string {
        return this.record.target;
    }

    isRunning(): boolean {
        return this.record.status === "running";
    }

    /* The tenant runs on the new storage. */
    isSwitched(): boolean {
        return this.record.switchedOn !== null;
    }

    /* While it is, the tenant can't be moved again: it's running, or its new storage lacks changes. */
    isUnfinished(): boolean {
        return this.isRunning() || (this.isFailed() && this.isSwitched());
    }

    /* Why it failed, or `null` when it didn't. */
    getFailure(): string | null {
        return this.isFailed() ? (this.record.error?.message ?? "The move failed.") : null;
    }

    /*
     * Whether an answer of the API is news. It can be older than what is known: it was asked for before
     * a move was started or tried again, or the API read something that is a moment behind.
     */
    isReplacedBy(answer: TenantMove): boolean {
        if (answer.id !== this.id) {
            return Date.parse(answer.record.startedOn) > Date.parse(this.record.startedOn);
        }
        const newerBy = Date.parse(answer.record.requestedOn) - Date.parse(this.record.requestedOn);
        if (newerBy !== 0) {
            return newerBy > 0;
        }
        // By itself, a move only gets further.
        return !this.isFinished() && (answer.isSwitched() || !this.isSwitched());
    }

    private isFailed(): boolean {
        return this.record.status === "failed";
    }

    private isFinished(): boolean {
        return this.record.status === "finished";
    }
}
