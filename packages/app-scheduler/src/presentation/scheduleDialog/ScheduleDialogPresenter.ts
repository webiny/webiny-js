import { makeAutoObservable } from "mobx";
import { runInAction } from "mobx";
import { GetScheduledActionUseCase } from "~/features/getScheduledAction/abstractions.js";
import { CancelScheduledActionUseCase } from "~/features/cancelScheduledAction/abstractions.js";
import { SchedulePublishActionUseCase } from "~/features/schedulePublishAction/abstractions.js";
import { ScheduleUnpublishActionUseCase } from "~/features/scheduleUnpublishAction/abstractions.js";
import { ScheduleActionType } from "~/types.js";
import type { SchedulerEntry } from "~/types.js";
import { DateFormatter } from "@webiny/app-admin";
import { formatUtcOffset } from "@webiny/app-admin";
import { ScheduleDialogPresenter as Abstraction } from "./abstractions.js";
import { type IScheduleDialogPresenter } from "./abstractions.js";
import { type IScheduleDialogPresenterViewModel } from "./abstractions.js";
import { type IScheduleDialogRescheduling } from "./abstractions.js";
import { type IScheduleDialogPresenterLoadParams } from "./abstractions.js";
import { type IScheduleDialogPresenterScheduleParams } from "./abstractions.js";
import { type IScheduleDialogPresenterCancelParams } from "./abstractions.js";

class ScheduleDialogPresenterImpl implements IScheduleDialogPresenter {
    private loading = false;
    private entry: SchedulerEntry | null = null;

    constructor(
        private readonly getScheduledAction: GetScheduledActionUseCase.Interface,
        private readonly cancelScheduledAction: CancelScheduledActionUseCase.Interface,
        private readonly schedulePublishAction: SchedulePublishActionUseCase.Interface,
        private readonly scheduleUnpublishAction: ScheduleUnpublishActionUseCase.Interface,
        private readonly dateFormatter: DateFormatter.Interface
    ) {
        makeAutoObservable(this);
    }

    get vm(): IScheduleDialogPresenterViewModel {
        return {
            loading: this.loading,
            entry: this.entry,
            rescheduling: this.getRescheduling()
        };
    }

    private getRescheduling(): IScheduleDialogRescheduling | null {
        const entry = this.entry;
        if (!entry) {
            return null;
        }
        const scheduleOn = entry.publishOn || entry.unpublishOn;
        if (!scheduleOn) {
            return null;
        }
        const actionName =
            entry.actionType === ScheduleActionType.publish ? "publish" : "unpublish";
        return {
            actionName,
            scheduleOn: `${this.dateFormatter.format(scheduleOn)} (${formatUtcOffset()})`
        };
    }

    async load(params: IScheduleDialogPresenterLoadParams): Promise<void> {
        this.loading = true;

        const result = await this.getScheduledAction.execute(params);

        // Nothing scheduled is not a failure here: the dialog offers to schedule an action.
        if (result.isFail() && !result.error.is("Scheduler/ScheduledAction/NotFound")) {
            runInAction(() => {
                this.loading = false;
            });
            throw result.error;
        }

        runInAction(() => {
            this.entry = result.isOk() ? result.value : null;
            this.loading = false;
        });
    }

    async schedule(params: IScheduleDialogPresenterScheduleParams): Promise<void> {
        const { targetId, namespace, scheduleOn, actionType } = params;

        const useCase = this.getScheduleUseCase(actionType);
        if (!useCase) {
            throw new Error(`Unsupported action type "${actionType}".`);
        }

        this.loading = true;

        const result = await useCase.execute({ namespace, targetId, scheduleOn });

        runInAction(() => {
            if (result.isOk()) {
                this.entry = null;
            }
            this.loading = false;
        });

        if (result.isFail()) {
            // The caller shows a success toast and runs `onCompleted` when this resolves.
            throw result.error;
        }
    }

    async cancel(params: IScheduleDialogPresenterCancelParams): Promise<void> {
        this.loading = true;

        const result = await this.cancelScheduledAction.execute(params);

        runInAction(() => {
            if (result.isOk()) {
                this.entry = null;
            }
            this.loading = false;
        });

        if (result.isFail()) {
            throw result.error;
        }
    }

    private getScheduleUseCase(actionType: ScheduleActionType) {
        switch (actionType) {
            case ScheduleActionType.publish:
                return this.schedulePublishAction;
            case ScheduleActionType.unpublish:
                return this.scheduleUnpublishAction;
            default:
                return null;
        }
    }

    reset(): void {
        this.entry = null;
        this.loading = false;
    }
}

export const ScheduleDialogPresenter = Abstraction.createImplementation({
    implementation: ScheduleDialogPresenterImpl,
    dependencies: [
        GetScheduledActionUseCase,
        CancelScheduledActionUseCase,
        SchedulePublishActionUseCase,
        ScheduleUnpublishActionUseCase,
        DateFormatter
    ]
});
