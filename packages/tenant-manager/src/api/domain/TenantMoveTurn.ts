/*
 * - `copying`: the tenant runs on its old storage, and the move can be canceled.
 * - `switching`: the tenant's record is about to name the new storage, or already does.
 * - `catchingUp`: the tenant runs on the new storage.
 */
type RunningPhase = "copying" | "switching" | "catchingUp";

export type TenantMovePhase = RunningPhase | "canceled" | "failed" | "finished";

/* One go at a move: root can try again after a failure, and then the earlier task may do nothing more. */
export interface TenantMoveRun {
    tenantId: string;
    moveId: string;
    /* In milliseconds. */
    startedAt: number;
}

/*
 * Which of a tenant's moves is the latest one, how far it is, and which run of its task may go on with
 * it. Root has one per tenant, and it's only replaced by a write that names the value it had. So of a
 * new move, a cancel, the switch, and another try, only one goes ahead. Stored as a string, because such
 * a write can't compare objects.
 */
export class TenantMoveTurn {
    private static readonly RUNNING: TenantMovePhase[] = ["copying", "switching", "catchingUp"];

    private constructor(
        public readonly moveId: string,
        public readonly phase: TenantMovePhase,
        /* When its run was started, or when it was canceled. In milliseconds. */
        public readonly at: number
    ) {}

    static start(moveId: string, now: Date): TenantMoveTurn {
        return new TenantMoveTurn(moveId, "copying", now.getTime());
    }

    /* Every turn that a run can have while its task may go on. */
    static ofRun({ moveId, startedAt }: TenantMoveRun): TenantMoveTurn[] {
        return TenantMoveTurn.RUNNING.map(phase => new TenantMoveTurn(moveId, phase, startedAt));
    }

    static parse(value: string): TenantMoveTurn {
        const [moveId, phase, at] = value.split("|");
        return new TenantMoveTurn(moveId, phase as TenantMovePhase, Number(at));
    }

    isRunning(): boolean {
        return TenantMoveTurn.RUNNING.includes(this.phase);
    }

    canBeCanceled(): boolean {
        return this.phase === "copying";
    }

    /* The same run gets further, or ends. */
    to(phase: Exclude<TenantMovePhase, "canceled">): TenantMoveTurn {
        return new TenantMoveTurn(this.moveId, phase, this.at);
    }

    cancel(now: Date): TenantMoveTurn {
        return new TenantMoveTurn(this.moveId, "canceled", now.getTime());
    }

    /* A new run after a failure behind the switch. It first makes sure that the switch is complete. */
    tryAgain(now: Date): TenantMoveTurn {
        return new TenantMoveTurn(this.moveId, "switching", now.getTime());
    }

    toString(): string {
        return [this.moveId, this.phase, this.at].join("|");
    }
}
