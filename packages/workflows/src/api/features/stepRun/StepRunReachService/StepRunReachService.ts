import { ReviewActor } from "~/api/domain/review/ReviewActor.js";
import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { TaskService } from "@webiny/api-core/features/task/TaskService/index.js";
import { STEP_RUN_TASK_DEFINITION_ID } from "~/api/features/stepRun/constants.js";
import type { StepRunTaskInput } from "~/api/features/stepRun/types.js";
import { ReviewTaskAbortService } from "~/api/features/stepRun/ReviewTaskAbortService/index.js";
import { StepRunReachService as Abstraction } from "./abstractions.js";
import { PersistenceError } from "~/api/domain/PersistenceError.js";

class StepRunReachServiceImpl implements Abstraction.Interface {
    public constructor(
        private taskService: TaskService.Interface,
        private identityContext: IdentityContext.Interface,
        private taskAbort: ReviewTaskAbortService.Interface,
        private logger: Logger.Interface
    ) {}

    public async reach({
        review,
        step,
        actor,
        owner,
        now,
        failure,
        startFailure
    }: Abstraction.Params) {
        const data = review.toData();
        const requester = data.createdBy;

        let reason = failure;
        let taskId: string | null = null;
        if (reason === null) {
            const input: StepRunTaskInput = { reviewId: data.id, stepId: step.id };
            const identity = ReviewActor.from(requester).toRequesterIdentity();
            try {
                const triggered = await this.identityContext.withIdentity(identity, () => {
                    return this.taskService.trigger({
                        definition: STEP_RUN_TASK_DEFINITION_ID,
                        name: `Workflow step: ${step.title}`,
                        input
                    });
                });
                if (triggered.isFail()) {
                    this.logger.error(
                        {
                            err: PersistenceError.sourceOf(triggered.error),
                            reviewId: data.id,
                            stepId: step.id
                        },
                        "Could not start the step run task."
                    );
                    reason = startFailure;
                } else {
                    taskId = triggered.value.id;
                }
            } catch (error) {
                this.logger.error(
                    { err: error, reviewId: data.id, stepId: step.id },
                    "Could not start the step run task."
                );
                reason = startFailure;
            }
        }

        const reached = review.reachRun({ actor, owner, taskId, now });
        if (reached.isFail()) {
            if (taskId !== null) {
                await this.taskAbort.abort({
                    taskIds: [taskId],
                    message: "The review could not be saved."
                });
            }
            return Result.fail(reached.error);
        }
        if (reason === null) {
            return Result.ok();
        }

        const failed = review.fail({ stepId: step.id, reason, now });
        if (failed.isFail()) {
            return Result.fail(failed.error);
        }
        return Result.ok();
    }
}

export const StepRunReachService = Abstraction.createImplementation({
    implementation: StepRunReachServiceImpl,
    dependencies: [TaskService, IdentityContext, ReviewTaskAbortService, Logger]
});
