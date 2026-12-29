import type { ITenantCopyCountPlace } from "./abstractions.js";
import type { TenantCopier } from "./abstractions.js";
import type { CopySource } from "./CopySource.js";
import type { CopyTarget } from "./CopyTarget.js";
import { TenantCopyConflictsError } from "./errors.js";
import { KindWalk } from "./KindWalk.js";
import type { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";
import type { TenantDataPageSize } from "~/domain/tenancy/TenantDataPageSize.js";
import type { TenantDataRecord } from "~/domain/tenancy/TenantDataRecord.js";
import { TenantDataTotals } from "~/domain/tenancy/TenantDataTotals.js";
import type { TenantDataTotalData } from "~/domain/tenancy/TenantDataTotals.js";

/*
 * Checks that the target can take the tenant's data, before anything is changed there. It lists every
 * record of the kinds it checks, so it counts them too.
 */
export class CheckStage {
    public constructor(
        private readonly source: CopySource,
        private readonly target: CopyTarget,
        private readonly pageSize: TenantDataPageSize
    ) {}

    /* Answers with what it counted, or `null` when it stopped before the end. */
    public async run(
        kinds: TenantDataKind[],
        from: ITenantCopyCountPlace,
        afterPage: (place: ITenantCopyCountPlace) => Promise<TenantCopier.Decision>
    ): Promise<TenantDataTotalData[] | null> {
        const now = new Date();
        const totals = TenantDataTotals.from(kinds, from.totals);
        const withFinder = await this.target.getKindsWithConflictFinder();
        const walk = new KindWalk({
            kinds: kinds.filter(kind => kind.hasUniqueFields() || withFinder.has(kind)),
            visitPart: async (kind, after) => {
                if (kind.hasUniqueFields()) {
                    // Any two records can share a value of a unique field, so they are compared at once.
                    const records = await this.source.readWhole(kind, now);
                    await this.checkRecords(kind, records);
                    totals.add(kind, records.length);
                    return null;
                }
                const params = { after, now, ...this.pageSize };
                const page = await this.source.readForCheck(kind, params);
                await this.checkRecords(kind, page.records);
                totals.add(kind, page.records.length);
                return page.next;
            },
            afterPart: at => afterPage({ at, totals: totals.toData() })
        });
        return (await walk.run(from.at)) ? totals.toData() : null;
    }

    private async checkRecords(kind: TenantDataKind, read: TenantDataRecord[]): Promise<void> {
        const records = read.filter(record => !record.skipped);
        const conflicts = kind.findConflicts(records);
        conflicts.push(...(await this.target.findConflicts(kind, records)));
        if (conflicts.length > 0) {
            throw new TenantCopyConflictsError(this.target.storage, conflicts);
        }
    }
}
