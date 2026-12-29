import { createAbstraction } from "@webiny/feature/api";

export interface ITaskClaimTarget {
    tenant: string;
    taskId: string;
}

/* One iteration of a task. */
export interface ITaskClaimRun extends ITaskClaimTarget {
    /* The id of the storage it works on: a tenant can be moved to another one meanwhile. */
    storage: string;
}

/**
 * Which process runs a task. Every process can see every task, so before one runs a task it claims
 * it, and only one claim can be held at a time. A claim expires unless its owner keeps extending it,
 * which is how the tasks of a process that died become free again.
 *
 * Each method resolves to whether this process holds the claim afterwards. A storage failure
 * rejects: the caller cannot tell whether it holds the claim, so it must not run the task.
 */
export interface ITaskClaim {
    /** Claims the task when nobody holds it, an expired claim counting as nobody. */
    take(target: ITaskClaimTarget, ttlMs: number): Promise<boolean>;
    /** Marks the task as running, under a claim this process holds, or else takes. */
    startRun(run: ITaskClaimRun, ttlMs: number): Promise<boolean>;
    /** Extends the claim of a run; `false` when this process no longer holds it. */
    keepRun(run: ITaskClaimRun, ttlMs: number): Promise<boolean>;
    /** Marks the run as ended, and keeps the claim for the next one. */
    endRun(run: ITaskClaimRun, ttlMs: number): Promise<boolean>;
    /** Drops the claim, with the run if one is given, and leaves anyone else's alone. */
    release(target: ITaskClaimTarget | ITaskClaimRun): Promise<void>;
}

export const TaskClaim = createAbstraction<ITaskClaim>("BackgroundTasks/TaskClaim");

export namespace TaskClaim {
    export type Interface = ITaskClaim;
    export type Target = ITaskClaimTarget;
    export type Run = ITaskClaimRun;
}
