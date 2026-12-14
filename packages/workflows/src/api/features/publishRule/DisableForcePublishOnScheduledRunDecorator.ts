import { ExecuteScheduledActionUseCase } from "@webiny/api-scheduler/exports/api/scheduler.js";
import { ScheduledPublishRun } from "~/api/features/publishRule/ScheduledPublishRun/index.js";

/**
 * A scheduled publish runs later as the scheduling user and fires the same before-publish hooks.
 * Scheduling never gets the force publish override, so neither does the run (force publish spec,
 * section 3, decision 7): the scheduled-run flag is set around the whole run and the publish rule
 * refuses the override while it is set. The scheduler packages cannot depend on workflows, hence
 * this decorator; without the scheduler nothing is decorated.
 */
class DisableForcePublishOnScheduledRunDecoratorImpl
    implements ExecuteScheduledActionUseCase.Interface
{
    public constructor(
        private scheduledPublishRun: ScheduledPublishRun.Interface,
        private decoratee: ExecuteScheduledActionUseCase.Interface
    ) {}

    public async execute(params: ExecuteScheduledActionUseCase.Params) {
        return this.scheduledPublishRun.run(() => this.decoratee.execute(params));
    }
}

export const DisableForcePublishOnScheduledRunDecorator =
    ExecuteScheduledActionUseCase.createDecorator({
        decorator: DisableForcePublishOnScheduledRunDecoratorImpl,
        dependencies: [ScheduledPublishRun]
    });
