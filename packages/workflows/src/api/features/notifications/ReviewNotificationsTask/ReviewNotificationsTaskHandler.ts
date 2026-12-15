import "@webiny/background-tasks/api/features/TaskController/augmentation.js";
import { TaskHandler } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { DeleteTaskUseCase } from "@webiny/background-tasks/api/features/DeleteTask/index.js";
import type { ReviewFact } from "~/api/domain/review/facts.js";
import type { ReviewData } from "~/api/domain/review/types.js";
import { ErrorLogFields } from "~/api/features/notifications/shared/ErrorLogFields.js";
import {
    REVIEW_NOTIFICATIONS_TASK_MAX_ITERATIONS,
    REVIEW_NOTIFICATIONS_TIMEOUT_ERROR_CODE,
    REVIEW_NOTIFICATIONS_TIMEOUT_ERROR_MESSAGE,
    REVIEW_NOTIFICATIONS_TIMEOUT_MARGIN_SECONDS
} from "~/api/features/notifications/shared/constants.js";
import { ReviewNotificationHandler } from "../ReviewNotificationHandler/index.js";
import type { ReviewNotificationsTaskInput, ReviewNotificationsTaskOutput } from "./types.js";

type RunParams = TaskHandler.RunParams<ReviewNotificationsTaskInput, ReviewNotificationsTaskOutput>;
type HookParams = TaskHandler.LifecycleHookParams<
    ReviewNotificationsTaskInput,
    ReviewNotificationsTaskOutput
>;

// Delivers the notifications of every saved review's facts, one fact at a time, every handler
// that can handle the fact in registration order. The cursor lives in the task output and is
// written before a fact is handled, so a repeated iteration skips a fact it already started: a
// notification is never sent twice, and one interrupted mid-way is lost. Before the second and
// later facts of an iteration the task checks the time left; when it is short the rest goes to
// the next iteration, and the last allowed iteration ends with the timeout error instead. The
// task record is deleted once the task ends, because it holds the review snapshot.
class ReviewNotificationsTaskHandlerImpl implements TaskHandler.Interface<
    ReviewNotificationsTaskInput,
    ReviewNotificationsTaskOutput
> {
    public constructor(
        private handlers: ReviewNotificationHandler.Interface[],
        private logger: Logger.Interface,
        private deleteTask: DeleteTaskUseCase.Interface
    ) {}

    public async run({ input, controller }: RunParams) {
        const output = controller.state.getOutput();
        let nextItem = output?.nextItem ?? 0;
        let nextFact = output?.nextFact ?? 0;
        let handledInIteration = 0;

        while (nextItem < input.items.length) {
            const item = input.items[nextItem];
            if (nextFact >= item.facts.length) {
                nextItem++;
                nextFact = 0;
                continue;
            }

            const isCloseToTimeout = controller.runtime.isCloseToTimeout(
                REVIEW_NOTIFICATIONS_TIMEOUT_MARGIN_SECONDS
            );
            if (handledInIteration > 0 && isCloseToTimeout) {
                const task = controller.state.getTask();
                if (task.iterations >= REVIEW_NOTIFICATIONS_TASK_MAX_ITERATIONS) {
                    this.logger.error(
                        { taskId: task.id, nextItem, nextFact },
                        "The review notifications did not finish in time."
                    );
                    return controller.response.error({
                        message: REVIEW_NOTIFICATIONS_TIMEOUT_ERROR_MESSAGE,
                        code: REVIEW_NOTIFICATIONS_TIMEOUT_ERROR_CODE
                    });
                }
                return controller.response.continue(input);
            }

            const fact = item.facts[nextFact];
            nextFact++;
            // oxlint-disable-next-line no-await-in-loop -- the cursor is saved before each fact.
            await controller.state.updateOutput({ nextItem, nextFact });
            handledInIteration++;
            // oxlint-disable-next-line no-await-in-loop -- the facts are delivered one at a time.
            await this.deliver(item.review, fact);
        }

        return controller.response.done();
    }

    public async onDone({ task }: HookParams) {
        await this.removeTask(task.id);
    }

    public async onError({ task }: HookParams) {
        await this.removeTask(task.id);
    }

    private async deliver(review: ReviewData, fact: ReviewFact) {
        for (const handler of this.handlers) {
            if (!handler.canHandle(fact)) {
                continue;
            }
            try {
                // oxlint-disable-next-line no-await-in-loop -- the handlers run one at a time.
                await handler.handle({ review, fact });
            } catch (error) {
                this.logger.error(
                    { ...ErrorLogFields.from(error), reviewId: review.id, event: fact.type },
                    "A workflow notification handler failed."
                );
            }
        }
    }

    private async removeTask(taskId: string) {
        try {
            const deleted = await this.deleteTask.execute(taskId);
            if (deleted.isFail()) {
                this.logger.error(
                    { ...ErrorLogFields.from(deleted.error), taskId },
                    "Could not delete the review notifications task."
                );
            }
        } catch (error) {
            this.logger.error(
                { ...ErrorLogFields.from(error), taskId },
                "Could not delete the review notifications task."
            );
        }
    }
}

export const ReviewNotificationsTaskHandler = TaskHandler.createImplementation({
    implementation: ReviewNotificationsTaskHandlerImpl,
    dependencies: [[ReviewNotificationHandler, { multiple: true }], Logger, DeleteTaskUseCase]
});
