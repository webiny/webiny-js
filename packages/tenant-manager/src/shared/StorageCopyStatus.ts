export type StorageCopyStatusValue = "copying" | "copied" | "failed" | "switched";

/* What the saved status of a copy means, for the API and the admin. */
export class StorageCopyStatus {
    private constructor(private readonly value: StorageCopyStatusValue) {}

    static from(value: StorageCopyStatusValue): StorageCopyStatus {
        return new StorageCopyStatus(value);
    }

    /* No outcome is saved yet. */
    isUnfinished(): boolean {
        return this.value === "copying";
    }

    /* Verified, and not used yet. A switch that failed halfway leaves it so, and can be repeated. */
    isWaitingForSwitch(): boolean {
        return this.value === "copied";
    }

    isFailed(): boolean {
        return this.value === "failed";
    }

    /* The tenant was switched to it. */
    isUsed(): boolean {
        return this.value === "switched";
    }
}
