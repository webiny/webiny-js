import { createAbstraction } from "@webiny/feature/admin";
import type { ScheduleActionType } from "~/types.js";
import type { SchedulerEntry } from "~/types.js";

export interface IScheduleDialogRescheduling {
    actionName: string;
    scheduleOn: string;
}

export interface IScheduleDialogPresenterViewModel {
    loading: boolean;
    entry: SchedulerEntry | null;
    rescheduling: IScheduleDialogRescheduling | null;
}

export interface IScheduleDialogPresenterLoadParams {
    namespace: string;
    id: string;
}

export interface IScheduleDialogPresenterScheduleParams {
    targetId: string;
    namespace: string;
    scheduleOn: Date;
    actionType: ScheduleActionType;
}

export interface IScheduleDialogPresenterCancelParams {
    id: string;
    namespace: string;
}

export interface IScheduleDialogPresenter {
    get vm(): IScheduleDialogPresenterViewModel;
    /**
     * Rejects when loading fails. Resolves with `vm.entry` set to null when nothing is scheduled, so
     * the two can't be confused.
     */
    load(params: IScheduleDialogPresenterLoadParams): Promise<void>;
    /** Rejects when scheduling fails, so the caller can show the error. */
    schedule(params: IScheduleDialogPresenterScheduleParams): Promise<void>;
    /** Rejects when cancelling fails, so the caller can show the error. */
    cancel(params: IScheduleDialogPresenterCancelParams): Promise<void>;
    reset(): void;
}

export const ScheduleDialogPresenter = createAbstraction<IScheduleDialogPresenter>(
    "Scheduler/ScheduleDialogPresenter"
);

export namespace ScheduleDialogPresenter {
    export type Interface = IScheduleDialogPresenter;
}
