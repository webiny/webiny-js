import { ExecuteScheduledActionUseCase } from "@webiny/api-scheduler/exports/api/scheduler.js";
import { ScheduledPublishRun } from "~/api/features/publishRule/ScheduledPublishRun/index.js";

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
