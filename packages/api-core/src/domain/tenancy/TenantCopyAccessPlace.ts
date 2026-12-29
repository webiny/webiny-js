import type { ITenantDataPlace } from "~/features/tenancy/TenantCopy/abstractions.js";
import type { TenantCopier } from "~/features/tenancy/TenantCopy/abstractions.js";

/* Plain JSON. */
export interface TenantCopyAccessPlaceData {
    /* `null` when it hasn't started. */
    at: ITenantDataPlace | null;
    round: number | null;
    /* When it was saved. */
    savedOn: string | null;
    /* Of the copy, which is finished by then. */
    report: TenantCopier.Report;
}

/*
 * How far a copy is with comparing who has access once more. That must have happened right before the
 * tenant is switched, so what was compared counts only for a short time.
 */
export class TenantCopyAccessPlace {
    /* Far longer than a copy's next run takes to start, unless something went wrong. */
    private static readonly COUNTS_FOR_MS = 2 * 60_000;

    private constructor(private readonly data: TenantCopyAccessPlaceData) {}

    static start(report: TenantCopier.Report): TenantCopyAccessPlace {
        return new TenantCopyAccessPlace({ at: null, round: null, savedOn: null, report });
    }

    static fromStored(data: TenantCopyAccessPlaceData): TenantCopyAccessPlace {
        return new TenantCopyAccessPlace(data);
    }

    get at(): ITenantDataPlace | null {
        return this.data.at;
    }

    /* `null` when a new one has to start. */
    get round(): number | null {
        return this.data.round;
    }

    get report(): TenantCopier.Report {
        return this.data.report;
    }

    /* Whether what was compared so far still counts. */
    isRecent(now: Date): boolean {
        const { savedOn } = this.data;
        if (savedOn === null) {
            return false;
        }
        return now.getTime() - Date.parse(savedOn) < TenantCopyAccessPlace.COUNTS_FOR_MS;
    }

    /* Everything has to be compared again. */
    restart(): TenantCopyAccessPlace {
        return TenantCopyAccessPlace.start(this.report);
    }

    moveTo(at: ITenantDataPlace, round: number, now: Date): TenantCopyAccessPlace {
        const { report } = this;
        return new TenantCopyAccessPlace({ at, round, savedOn: now.toISOString(), report });
    }

    toData(): TenantCopyAccessPlaceData {
        return this.data;
    }
}
