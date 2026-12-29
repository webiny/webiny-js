import { createAbstraction } from "@webiny/feature/api";

export interface IMovedAction {
    id: string;
    namespace: string;
}

export interface IMovedActionGate {
    mustWait(action: IMovedAction): Promise<boolean>;
}

/*
 * Holds back a scheduled action that comes due shortly after its tenant was moved to another storage. The
 * new storage can lack it, or still have one that already ran on the old storage, or was rescheduled or
 * canceled there.
 */
export const MovedActionGate = createAbstraction<IMovedActionGate>("Scheduler/MovedActionGate");

export namespace MovedActionGate {
    export type Interface = IMovedActionGate;
    export type Action = IMovedAction;
}
