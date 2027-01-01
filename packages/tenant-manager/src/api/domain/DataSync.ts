import type { DataSyncRecord } from "~/shared/DataSyncRecord.js";
import type { DataSyncStatus } from "~/shared/DataSyncRecord.js";
import type { TenantMove } from "./TenantMove.js";

/*
 * A move as the people in the tenant see it once the tenant runs on the new storage: whether what they
 * changed on the old one has arrived. For them it's over before the move is, which goes on until no
 * background task can write to the old storage either.
 */
export class DataSync {
    private constructor(private readonly move: TenantMove) {}

    static of(move: TenantMove): DataSync {
        return new DataSync(move);
    }

    describe(now: Date): DataSyncRecord {
        return { id: this.move.id, status: this.getStatus(now) };
    }

    private getStatus(now: Date): DataSyncStatus {
        // A move that fails after that no longer concerns them.
        if (this.move.isFinished() || this.move.hasChangesOfPeople()) {
            return "finished";
        }
        return this.move.isFailed(now) ? "failed" : "running";
    }
}
