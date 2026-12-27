import type { ITenantDataPlace } from "./abstractions.js";
import type { TenantCopier } from "./abstractions.js";
import type { TenantDataReader } from "./abstractions.js";
import type { CopySource } from "./CopySource.js";
import type { CopyTarget } from "./CopyTarget.js";
import { TenantCopyConflictsError } from "./errors.js";
import { KindWalk } from "./KindWalk.js";
import type { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";
import type { TenantDataPageSize } from "~/domain/tenancy/TenantDataPage.js";
import { WHOLE_KIND } from "~/domain/tenancy/TenantDataPage.js";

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
                // Any two records can share a value of a unique field, so they are compared at once.
                const page = kind.hasUniqueFields()
                    ? await this.source.read(kind, { after, now, ...WHOLE_KIND })
                    : await this.source.readForCheck(kind, { after, now, ...this.pageSize });
                await this.checkPage(kind, page);
                return page.next;
            },
            afterPart: afterPage
        });
        return walk.run(from);
    }

    private async checkPage(kind: TenantDataKind, page: TenantDataReader.Page): Promise<void> {
        const records = page.records.filter(record => !record.skipped);
        const conflicts = kind.findConflicts(records);
        conflicts.push(...(await this.target.findConflicts(kind, records)));
        if (conflicts.length > 0) {
            throw new TenantCopyConflictsError(this.target.storage, conflicts);
        }
    }
}
