import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { CatchUpWait } from "@webiny/api-core/domain/tenancy/CatchUpWait.js";
import { ScheduledActionInputHandler } from "@webiny/api-kernel-core";
import type { IScheduledActionEvent } from "@webiny/api-kernel-core";
import type { IScheduledActionEventPayload } from "@webiny/api-kernel-core";
import type { IScheduledActionResult } from "@webiny/api-kernel-core";
import type { InputContext } from "@webiny/api-kernel-core";
import type { NextFunction } from "@webiny/api-kernel-core";
import { SCHEDULED_ACTION_EVENT_IDENTIFIER } from "~/constants.js";
import { ScheduledActionNotFoundError } from "~/domain/errors.js";
import { ScheduledAction } from "~/domain/ScheduledAction.js";
import { GetScheduledActionUseCase } from "~/features/GetScheduledAction/abstractions.js";
import { MovedActionGate } from "~/features/MovedActionGate/index.js";
import { SchedulerService } from "~/shared/abstractions.js";

const SUCCESS: IScheduledActionResult = { success: true };

/*
 * Tries a scheduled action again later while its tenant's new storage can still lack it. Register it last,
 * around everything that marks an action as run.
 */
class WaitForMovedActionDecoratorImpl implements ScheduledActionInputHandler.Interface {
    public constructor(
        private readonly gate: MovedActionGate.Interface,
        private readonly scheduler: SchedulerService.Interface,
        private readonly getScheduledAction: GetScheduledActionUseCase.Interface,
        private readonly identityContext: IdentityContext.Interface,
        private readonly tenantContext: TenantContext.Interface,
        private readonly decoratee: ScheduledActionInputHandler.Interface
    ) {}

    public async execute(
        inputCtx: InputContext<IScheduledActionEvent>,
        next: NextFunction
    ): Promise<IScheduledActionResult> {
        const input = inputCtx.input[SCHEDULED_ACTION_EVENT_IDENTIFIER];
        const { id, namespace } = input;
        if (await this.gate.mustWait({ id, namespace })) {
            await this.retryLater(input);
            return SUCCESS;
        }
        if (input.waitingSince && !(await this.isStillDue(input))) {
            return SUCCESS;
        }
        return this.decoratee.execute(inputCtx, next);
    }

    private retryLater(input: IScheduledActionEventPayload): Promise<void> {
        const now = new Date();
        const { id, namespace, tenant, scheduleFor, waitingSince } = input;
        const wait = CatchUpWait.resume(waitingSince, now);
        return this.scheduler.retryLater({
            id,
            namespace,
            tenant: tenant || this.tenantContext.getTenant().id,
            scheduleFor: new Date(scheduleFor),
            waitingSince: wait.since,
            inSeconds: wait.getSecondsToNextCheck(now)
        });
    }

    /* While it waited, it can have been canceled, or rescheduled: that has a schedule of its own. */
    private isStillDue(input: IScheduledActionEventPayload): Promise<boolean> {
        const { id, namespace, scheduleFor } = input;
        // Reading it needs a permission, and nobody is signed in.
        return this.identityContext.withoutAuthorization(async () => {
            const found = await this.getScheduledAction.execute({ id, namespace });
            if (found.isOk()) {
                return ScheduledAction.fromStored(found.value).isDueOn(new Date(scheduleFor));
            }
            if (found.error instanceof ScheduledActionNotFoundError) {
                return false;
            }
            throw found.error;
        });
    }
}

export const WaitForMovedActionDecorator = ScheduledActionInputHandler.createDecorator({
    decorator: WaitForMovedActionDecoratorImpl,
    dependencies: [
        MovedActionGate,
        SchedulerService,
        GetScheduledActionUseCase,
        IdentityContext,
        TenantContext
    ]
});
