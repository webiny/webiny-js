import type { ITenantCopyVerifyPlace } from "./abstractions.js";
import type { TenantCopier } from "./abstractions.js";
import type { CopyTarget } from "./CopyTarget.js";
import { TenantCopyDiffersError } from "./errors.js";
import { KindWalk } from "./KindWalk.js";
import { TenantDataCounts } from "~/domain/tenancy/TenantDataCounts.js";
import type { TenantDataCountsData } from "~/domain/tenancy/TenantDataCounts.js";
import type { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";

/*
 * More than are copied at once: a part only keeps what differs, and every part costs a visit to the
 * storage and a saved checkpoint, however few records it has.
 */
const RECORDS_PER_PART = 1000;

type AfterPart = (place: ITenantCopyVerifyPlace) => Promise<TenantCopier.Decision>;

/*
 * Compares the content of every record on the target with what was written there. It doesn't look at the
 * source: what was changed there since is carried over after the switch.
 */
export class VerifyStage {
    public constructor(private readonly target: CopyTarget) {}

    /* Answers with what the copy has, or `null` when it stopped before the end. */
    public async run(
        kinds: TenantDataKind[],
        from: ITenantCopyVerifyPlace | null,
        afterPart: AfterPart
    ): Promise<TenantDataCountsData | null> {
        const counts = TenantDataCounts.from(from?.counts);
        const walk = new KindWalk({
            kinds,
            visitPart: async (kind, after) => {
                const params = { after, limit: RECORDS_PER_PART };
                const part = await this.target.verify(kind, params);
                if (part.differences.length > 0) {
                    throw new TenantCopyDiffersError(this.target.storage, part.differences);
                }
                counts.add(kind, part.types);
                return part.next;
            },
            afterPart: at => afterPart({ at, counts: counts.toData() })
        });
        return (await walk.run(from?.at ?? null)) ? counts.toData() : null;
    }
}
