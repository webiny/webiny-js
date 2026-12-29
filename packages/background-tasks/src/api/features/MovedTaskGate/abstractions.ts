import { createAbstraction } from "@webiny/feature/api";

export interface IMovedTaskGate {
    /*
     * How many seconds a task has to wait before its next run, or `null` when it can run now. Ask only
     * when no run of the task is going on.
     */
    getSecondsToWait(taskId: string): Promise<number | null>;
}

/*
 * Holds back a task whose tenant was just moved to another storage: what its last run wrote to the old
 * storage has to arrive on the new one first, also that it finished and deleted itself. A task that was
 * created on the new storage doesn't wait, except in the first seconds after the switch.
 */
export const MovedTaskGate = createAbstraction<IMovedTaskGate>("Tasks/MovedTaskGate");

export namespace MovedTaskGate {
    export type Interface = IMovedTaskGate;
}
