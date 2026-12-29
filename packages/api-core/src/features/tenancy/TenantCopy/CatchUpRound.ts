import type { TenantCatchUp } from "./abstractions.js";
import type { CopySource } from "./CopySource.js";
import type { CopyTarget } from "./CopyTarget.js";
import { KindCatchUp } from "./KindCatchUp.js";
import { KindWalk } from "./KindWalk.js";
import type { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";
import type { TenantDataPageSize } from "~/domain/tenancy/TenantDataPageSize.js";

type Phase = TenantCatchUp.Checkpoint["phase"];

interface CatchUpRoundParams {
    source: CopySource;
    target: CopyTarget;
    /* In copy order. */
    kinds: TenantDataKind[];
    pageSize: TenantDataPageSize;
    afterBatch: TenantCatchUp.Params["afterBatch"];
}

interface PhaseWork {
    phase: Phase;
    kinds: TenantDataKind[];
    visitPart(
        catchUp: KindCatchUp,
        kind: TenantDataKind,
        after: string | null
    ): Promise<string | null>;
}

/* One call of a round: goes on from a checkpoint until it's told to stop, or everything is done. */
export class CatchUpRound {
    public constructor(private readonly params: CatchUpRoundParams) {}

    /* Answers with the checkpoint it stopped at, or `null` when it's finished. */
    public async run(from: TenantCatchUp.Checkpoint): Promise<TenantCatchUp.Checkpoint | null> {
        const { round } = from;
        const phases = this.createPhases(round);
        const start = phases.findIndex(({ phase }) => phase === from.phase);
        for (let index = start; index < phases.length; index++) {
            const place = index === start ? from.place : null;
            const stoppedAt = await this.runPhase(round, phases[index], place);
            if (stoppedAt) {
                return stoppedAt;
            }
            const next = phases[index + 1];
            const checkpoint = next && { round, phase: next.phase, place: null };
            if (checkpoint && (await this.save(checkpoint)) === "stop") {
                return checkpoint;
            }
        }
        return null;
    }

    private createPhases(round: number): PhaseWork[] {
        const { kinds, target } = this.params;
        const paged = kinds.filter(kind => !kind.hasUniqueFields());
        return [
            {
                phase: "changes",
                kinds,
                visitPart: async (catchUp, kind, after) => {
                    if (!kind.hasUniqueFields()) {
                        return catchUp.runPage(after);
                    }
                    await catchUp.runWhole();
                    return null;
                }
            },
            {
                // The other way around: a model, for example, can only go after its entries.
                phase: "deletions",
                kinds: [...paged].reverse(),
                visitPart: (catchUp, _kind, after) => catchUp.runDeletions(after, false)
            },
            {
                phase: "leftovers",
                kinds: [...paged].reverse(),
                visitPart: (catchUp, _kind, after) => catchUp.runDeletions(after, true)
            },
            {
                phase: "followUp",
                kinds,
                visitPart: (_catchUp, kind, after) => target.followUp(kind, { round, after })
            }
        ];
    }

    private async runPhase(
        round: number,
        { phase, kinds, visitPart }: PhaseWork,
        from: TenantCatchUp.Checkpoint["place"]
    ): Promise<TenantCatchUp.Checkpoint | null> {
        const { source, target, pageSize } = this.params;
        let checkpoint: TenantCatchUp.Checkpoint = { round, phase, place: from };
        const walk = new KindWalk({
            kinds,
            visitPart: (kind, after) => {
                const catchUp = new KindCatchUp({ source, target, kind, round, pageSize });
                return visitPart(catchUp, kind, after);
            },
            afterPart: place => {
                checkpoint = { round, phase, place };
                return this.save(checkpoint);
            }
        });
        return (await walk.run(from)) ? null : checkpoint;
    }

    private async save(checkpoint: TenantCatchUp.Checkpoint) {
        return (await this.params.afterBatch?.(checkpoint)) ?? "continue";
    }
}
