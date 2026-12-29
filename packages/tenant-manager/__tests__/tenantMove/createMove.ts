import type { TenantCopier } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { TenantMove } from "~/api/domain/TenantMove.js";

/* A new move of a tenant from the default storage. */
export const createMove = (tenantId = "acme"): TenantMove => {
    return TenantMove.start({ tenantId, source: "default", target: "pg" }, new Date());
};

/* Of a copy of 4 articles, of which these are done. */
export const createCheckpoint = (
    stage: TenantCopier.Checkpoint["stage"],
    done = 0,
    place: unknown = null
): TenantCopier.Checkpoint => {
    return {
        stage,
        place,
        stats: { transferred: { articles: done }, blackholed: {}, unmatched: {} },
        totals: [{ kind: "articles", label: "Articles", count: 4 }]
    } as TenantCopier.Checkpoint;
};
