import type { ITenantDataPlace } from "./abstractions.js";
import type { TenantCopier } from "./abstractions.js";
import type { CopySource } from "./CopySource.js";
import type { CopyTarget } from "./CopyTarget.js";
import { TenantCopyConflictsError } from "./errors.js";
import { KindWalk } from "./KindWalk.js";
import type { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";
import type { TenantDataPageSize } from "~/domain/tenancy/TenantDataPageSize.js";
import type { TenantDataRecord } from "~/domain/tenancy/TenantDataRecord.js";

/* Checks that the target can take the tenant's data, before anything is changed there. */
export class CheckStage {
    public constructor(
        private readonly source: CopySource,
        private readonly target: CopyTarget,
        private readonly pageSize: TenantDataPageSize
    ) {}

    /* Answers `false` when it stopped before the end. */
    public async run(
        kinds: TenantDataKind[],
        from: ITenantDataPlace | null,
        afterPage: (place: ITenantDataPlace) => Promise<TenantCopier.Decision>
    ): Promise<boolean> {
        const now = new Date();
        const withFinder = await this.target.getKindsWithConflictFinder();
        const walk = new KindWalk({
            kinds: kinds.filter(kind => kind.hasUniqueFields() || withFinder.has(kind)),
            visitPart: async (kind, after) => {
                if (kind.hasUniqueFields()) {
                    // Any two records can share a value of a unique field, so they are compared at once.
                    await this.checkRecords(kind, await this.source.readWhole(kind, now));
                    return null;
                }
                const params = { after, now, ...this.pageSize };
                const page = await this.source.readForCheck(kind, params);
                await this.checkRecords(kind, page.records);
                return page.next;
            },
            afterPart: afterPage
        });
        return walk.run(from);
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
