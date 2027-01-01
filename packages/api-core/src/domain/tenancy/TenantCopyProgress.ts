import type { TenantCopier } from "~/features/tenancy/TenantCopy/abstractions.js";

/* How much of one kind of data is copied. Plain JSON. */
export interface TenantCopyProgressData {
    /* The kind's id. */
    kind: string;
    label: string;
    done: number;
    /* `null` when it isn't known before all of it is copied. */
    total: number | null;
}

type CopyPlace = Pick<TenantCopier.Checkpoint, "stage" | "stats" | "totals">;

const STAGES_BEFORE_COPIED: CopyPlace["stage"][] = ["check", "count", "copy"];

/* How far a copy is, going by its checkpoint. */
export class TenantCopyProgress {
    private constructor(private readonly place: CopyPlace) {}

    static from(place: CopyPlace): TenantCopyProgress {
        return new TenantCopyProgress(place);
    }

    /* A record that is left behind on purpose is done too. */
    toData(): TenantCopyProgressData[] {
        const { stats, totals, stage } = this.place;
        const isCopied = !STAGES_BEFORE_COPIED.includes(stage);
        return totals.map(({ kind, label, count }) => {
            const skipped = stats.blackholed[TenantCopyProgress.pipelineOfSkipped(kind)] ?? 0;
            const done = (stats.transferred[kind] ?? 0) + skipped;
            if (isCopied) {
                return { kind, label, done, total: done };
            }
            // The tenant is in use, so there can be more records by now than were counted.
            const total = count === null ? null : Math.max(count, done);
            return { kind, label, done, total };
        });
    }

    /* In a copy's stats, the copied records of a kind are counted under its id, and these apart. */
    static pipelineOfSkipped(kindId: string): string {
        return `${kindId}:skipped`;
    }
}
