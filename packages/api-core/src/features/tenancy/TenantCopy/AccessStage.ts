import type { TenantCopier } from "./abstractions.js";
import type { CopySource } from "./CopySource.js";
import type { CopyTarget } from "./CopyTarget.js";
import { TenantCopyAccessNotRefreshedError } from "./errors.js";
import { KindCatchUp } from "./KindCatchUp.js";
import { KindWalk } from "./KindWalk.js";
import { CatchUpConflict } from "~/domain/tenancy/CatchUpConflict.js";
import type { TenantCopyAccessPlace } from "~/domain/tenancy/TenantCopyAccessPlace.js";
import type { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";
import type { TenantDataPageSize } from "~/domain/tenancy/TenantDataPageSize.js";

const MAX_CONFLICTS = 10;

/*
 * Compares what decides who has access with the source once more, right before the tenant can be
 * switched. Someone who was removed during the copy, or a key that was deleted, would have access again
 * after the switch. There are few of these records, so it's quick. A copy that was interrupted here for
 * a while, for example because its server was restarted, compares all of them again.
 */
export class AccessStage {
    public constructor(
        private readonly source: CopySource,
        private readonly target: CopyTarget,
        private readonly pageSize: TenantDataPageSize
    ) {}

    /* Answers `false` when it stopped before the end. */
    public async run(
        kinds: TenantDataKind[],
        from: TenantCopyAccessPlace,
        afterKind: (place: TenantCopyAccessPlace) => Promise<TenantCopier.Decision>
    ): Promise<boolean> {
        const { source, target, pageSize } = this;
        const start = from.isRecent(new Date()) ? from : from.restart();
        const round = start.round ?? (await target.startRound());
        const walk = new KindWalk({
            kinds: kinds.filter(kind => kind.decidesAccess),
            visitPart: async kind => {
                await new KindCatchUp({ source, target, kind, round, pageSize }).runWhole();
                return null;
            },
            afterPart: at => afterKind(start.moveTo(at, round, new Date()))
        });
        if (!(await walk.run(start.at))) {
            return false;
        }
        await this.assertNoConflicts(kinds, round);
        return true;
    }

    /* From what was saved, because a call that found them can have crashed before it got here. */
    private async assertNoConflicts(kinds: TenantDataKind[], round: number): Promise<void> {
        const { target } = this;
        const summary = await target.summarise(round, MAX_CONFLICTS);
        if (summary.conflictCount > 0) {
            const conflicts = CatchUpConflict.fromSummary(summary.conflicts, kinds);
            throw new TenantCopyAccessNotRefreshedError(
                target.storage,
                summary.conflictCount,
                conflicts.map(conflict => conflict.toData())
            );
        }
    }
}
