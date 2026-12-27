import type { ITenantDataCountPlace } from "./abstractions.js";
import type { TenantCopier } from "./abstractions.js";
import type { CopySource } from "./CopySource.js";
import type { CopyTarget } from "./CopyTarget.js";
import { TenantCopyDiffersError } from "./errors.js";
import { KindWalk } from "./KindWalk.js";
import { TenantDataCounts } from "~/domain/tenancy/TenantDataCounts.js";
import type { TenantDataCountsData } from "~/domain/tenancy/TenantDataCounts.js";
import type { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";
import type { TenantDataPageSize } from "~/domain/tenancy/TenantDataPage.js";

type AfterPart = (place: ITenantDataCountPlace) => Promise<TenantCopier.Decision>;

/* Nothing has expired by then, so a count with it has every item. */
const BEFORE_ANY_EXPIRY = new Date(0);

/*
 * Counts both sides. The source is counted anew, so it also notices what changed there meanwhile, except
 * for the kinds that the copy itself has counted.
 */
export class VerifyStage {
    public constructor(
        private readonly source: CopySource,
        private readonly target: CopyTarget,
        private readonly pageSize: TenantDataPageSize,
        /* How many records were copied, by the id of their kind. */
        private readonly copied: Record<string, number>
    ) {}

    /* Answers with the counts, or `null` when it stopped before the end. */
    public async run(
        kinds: TenantDataKind[],
        from: ITenantDataCountPlace | null,
        afterPart: AfterPart
    ): Promise<TenantDataCountsData | null> {
        const now = from ? new Date(from.now) : new Date();
        const inTenant = TenantDataCounts.from(from?.counts.source);
        const inCopy = TenantDataCounts.from(from?.counts.target);
        const countedByCopy = await this.source.getKindsCountedByCopy();
        const save = (
            side: ITenantDataCountPlace["side"],
            at: ITenantDataCountPlace["at"]
        ): Promise<TenantCopier.Decision> => {
            const counts = { source: inTenant.toData(), target: inCopy.toData() };
            return afterPart({ side, at, counts, now: now.toISOString() });
        };

        if (from?.side !== "target") {
            const sourceWalk = new KindWalk({
                kinds,
                visitPart: async (kind, after) => {
                    if (countedByCopy.has(kind)) {
                        inTenant.addCounts(kind, { [kind.id]: this.copied[kind.id] ?? 0 });
                        return null;
                    }
                    const params = { after, now, ...this.pageSize };
                    const { counts, next } = await this.source.count(kind, params);
                    inTenant.addCounts(kind, counts);
                    return next;
                },
                afterPart: at => save("source", at)
            });
            const isCounted = await sourceWalk.run(from?.at ?? null);
            if (!isCounted || (await save("target", null)) === "stop") {
                return null;
            }
        }

        const targetWalk = new KindWalk({
            kinds,
            visitPart: async (kind, after) => {
                const { limit } = this.pageSize;
                // The copy's own count includes what has expired since.
                const params = {
                    after,
                    limit,
                    now: countedByCopy.has(kind) ? BEFORE_ANY_EXPIRY : now
                };
                const { counts, next } = await this.target.count(kind, params);
                inCopy.addCounts(kind, counts);
                return next;
            },
            afterPart: at => save("target", at)
        });
        if (!(await targetWalk.run(from?.side === "target" ? from.at : null))) {
            return null;
        }

        const differences = kinds.flatMap(kind => inTenant.findDifferences(kind, inCopy));
        if (differences.length > 0) {
            throw new TenantCopyDiffersError(this.target.storage, differences);
        }
        return inTenant.toData();
    }
}
