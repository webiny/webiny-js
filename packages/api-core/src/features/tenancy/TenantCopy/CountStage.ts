import type { ITenantCopyCountPlace } from "./abstractions.js";
import type { TenantCopier } from "./abstractions.js";
import type { CopySource } from "./CopySource.js";
import { KindWalk } from "./KindWalk.js";
import type { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";
import { TenantDataTotals } from "~/domain/tenancy/TenantDataTotals.js";
import type { TenantDataTotalData } from "~/domain/tenancy/TenantDataTotals.js";

/* Counts what there is to copy and the check didn't count, so that a person can see how far the copy is. */
export class CountStage {
    public constructor(private readonly source: CopySource) {}

    /* Answers `null` when it stopped before the end. */
    public async run(
        kinds: TenantDataKind[],
        from: ITenantCopyCountPlace,
        afterPart: (place: ITenantCopyCountPlace) => Promise<TenantCopier.Decision>
    ): Promise<TenantDataTotalData[] | null> {
        const now = new Date();
        const totals = TenantDataTotals.from(kinds, from.totals);
        const walk = new KindWalk({
            // The one to go on with can be counted in part.
            kinds: kinds.filter(kind => !totals.has(kind) || kind.id === from.at?.kind),
            visitPart: async (kind, after) => {
                const { count, next } = await this.source.count(kind, { after, now });
                totals.add(kind, count);
                return next;
            },
            afterPart: at => afterPart({ at, totals: totals.toData() })
        });
        return (await walk.run(from.at)) ? totals.toData() : null;
    }
}
