import type { StorageCopyRecord } from "~/shared/StorageCopyRecord.js";
import type { StorageCopyReport } from "~/shared/StorageCopyRecord.js";
import { StorageCopyStatus } from "~/shared/StorageCopyStatus.js";

/* A tenant's latest copy to another storage, as far as the admin knows. */
export class StorageCopy {
    private constructor(private readonly record: StorageCopyRecord) {}

    static from(record: StorageCopyRecord): StorageCopy {
        return new StorageCopy(record);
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

    /* Changes made in the tenant after this can be missing from the copy. */
    get startedOn(): string {
        return this.record.startedOn;
    }

    get report(): StorageCopyReport | null {
        return this.record.report;
    }

    isRunning(): boolean {
        return this.status.isUnfinished();
    }

    isWaitingForSwitch(): boolean {
        return this.status.isWaitingForSwitch();
    }

    isUsed(): boolean {
        return this.status.isUsed();
    }

    /* Why it failed, or `null` when it didn't. */
    getFailure(): string | null {
        if (!this.status.isFailed()) {
            return null;
        }
        return this.record.error?.message ?? "The copy failed.";
    }

    /*
     * Whether an answer of the API is news. It can be older than what is known: it was asked for before
     * a copy was started or used, or the API read an index that is a moment behind.
     */
    isReplacedBy(answer: StorageCopy): boolean {
        if (answer.id === this.id) {
            return !this.isUsed();
        }
        return Date.parse(answer.startedOn) > Date.parse(this.startedOn);
    }

    private get status(): StorageCopyStatus {
        return StorageCopyStatus.from(this.record.status);
    }
}
