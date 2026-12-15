import { AssignmentRecords } from "~/api/domain/assignment/AssignmentRecords.js";
import { Result } from "@webiny/feature/api";
import { EventPublisher } from "@webiny/api-core/features/eventPublisher/index.js";
import { ConcurrencySlots } from "@webiny/utils";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { AssignmentRepository } from "~/api/domain/assignment/abstractions/AssignmentRepository.js";
import type { AssignmentRecordValues } from "~/api/domain/assignment/types.js";
import { Review } from "~/api/domain/review/Review.js";
import type { ReviewFact } from "~/api/domain/review/facts.js";
import type { ReviewData } from "~/api/domain/review/types.js";
import { ReviewTargetSyncError } from "~/api/domain/review/errors.js";
import { ReviewRepository } from "~/api/domain/review/abstractions/ReviewRepository.js";
import { ReviewNotificationQueue } from "~/api/features/notifications/ReviewNotificationQueue/index.js";
import { ReviewTargetSync } from "../ReviewTargetSync/abstractions.js";
import { ReviewTaskAbortService } from "~/api/features/stepRun/ReviewTaskAbortService/index.js";
import { ReviewApprovedEvent } from "../ApproveReviewStep/events.js";
import { ReviewStepApprovedEvent } from "../ApproveReviewStep/events.js";
import { ReviewCancelledEvent } from "../CancelReview/events.js";
import { ReviewOverriddenEvent } from "../OverrideReview/events.js";
import { type ReviewEvent } from "../shared/events.js";
import { ReviewStepFailedEvent } from "../shared/events.js";
import { ReviewRequestedEvent } from "../RequestReview/events.js";
import { ReviewStepReachedEvent } from "../ReviewStepReacher/events.js";
import { ReviewStepReassignedEvent } from "../ReassignReviewStep/events.js";
import { ReviewStepRejectedEvent } from "../RejectReviewStep/events.js";
import { ReviewStepRestartedEvent } from "../RestartReviewStep/events.js";
import { ReviewStepStartedEvent } from "../StartReviewStep/events.js";
import { ReviewStepTakenOverEvent } from "../TakeOverReviewStep/events.js";
import { ReviewSaver as ReviewSaverAbstraction } from "./abstractions.js";
import { PersistenceError } from "~/api/domain/PersistenceError.js";

const ASSIGNMENT_WRITE_CONCURRENCY = 5;

class ReviewSaverImpl implements ReviewSaverAbstraction.Interface {
    constructor(
        private repository: ReviewRepository.Interface,
        private targetSyncs: ReviewTargetSync.Interface[],
        private eventPublisher: EventPublisher.Interface,
        private assignments: AssignmentRepository.Interface,
        private logger: Logger.Interface,
        private taskAbort: ReviewTaskAbortService.Interface,
        private notifications: ReviewNotificationQueue.Interface
    ) {}

    async save(review: Review): ReviewSaverAbstraction.Return {
        review.prepareForSave();
        const facts = review.pullFacts();

        const data = review.toData();
        const isNew = facts.some(fact => fact.type === "requested");
        let result;
        if (isNew) {
            result = await this.repository.create(data);
        } else {
            result = await this.repository.update(data);
        }
        if (result.isFail()) {
            const taskIds: string[] = [];
            for (const fact of facts) {
                if (fact.type === "stepReached" && fact.taskId) {
                    taskIds.push(fact.taskId);
                }
            }
            await this.taskAbort.abort({
                taskIds,
                message: "The review could not be saved."
            });
            return Result.fail(result.error);
        }
        const saved = result.value;

        const records: AssignmentRecordValues[] = [];
        for (const fact of facts) {
            records.push(...AssignmentRecords.toValues(saved, fact));
        }
        const slots = new ConcurrencySlots(ASSIGNMENT_WRITE_CONCURRENCY);
        const runs = records.map(async values => {
            await slots.acquire();
            try {
                const created = await this.assignments.create(values);
                if (created.isFail()) {
                    this.logger.error(
                        {
                            err: PersistenceError.sourceOf(created.error),
                            reviewId: saved.id,
                            stepId: values.stepId,
                            source: values.source
                        },
                        "Could not write an assignment record; the review was saved without it."
                    );
                }
            } catch (error) {
                this.logger.error(
                    {
                        err: error,
                        reviewId: saved.id,
                        stepId: values.stepId,
                        source: values.source
                    },
                    "Could not write an assignment record; the review was saved without it."
                );
            } finally {
                slots.release();
            }
        });
        await Promise.all(runs);

        let synced: Result<void, Error> = Result.ok();
        const targetSync = this.targetSyncs.findLast(item => item.canSync(saved.model));
        if (targetSync) {
            try {
                synced = await targetSync.sync({
                    review: saved,
                    systemWorkflow: Review.fromData(saved).getSystemWorkflow()
                });
            } catch (error) {
                synced = Result.fail(error instanceof Error ? error : new Error(String(error)));
            }
        }

        await this.notifications.enqueue({ review: saved, facts });

        for (const fact of facts) {
            const event = this.createEvent(saved, fact);
            // oxlint-disable-next-line no-await-in-loop -- the facts are published in order, one at a time.
            await this.eventPublisher.publish(event);
        }

        if (synced.isFail()) {
            return Result.fail(new ReviewTargetSyncError({ review: saved, error: synced.error }));
        }
        return Result.ok(saved);
    }

    private createEvent(review: ReviewData, fact: ReviewFact): ReviewEvent {
        switch (fact.type) {
            case "requested":
                return new ReviewRequestedEvent({ review, fact });
            case "stepReached":
                return new ReviewStepReachedEvent({ review, fact });
            case "stepStarted":
                return new ReviewStepStartedEvent({ review, fact });
            case "stepTakenOver":
                return new ReviewStepTakenOverEvent({ review, fact });
            case "stepReassigned":
                return new ReviewStepReassignedEvent({ review, fact });
            case "stepApproved":
                return new ReviewStepApprovedEvent({ review, fact });
            case "stepRejected":
                return new ReviewStepRejectedEvent({ review, fact });
            case "stepFailed":
                return new ReviewStepFailedEvent({ review, fact });
            case "stepRestarted":
                return new ReviewStepRestartedEvent({ review, fact });
            case "cancelled":
                return new ReviewCancelledEvent({ review, fact });
            case "approved":
                return new ReviewApprovedEvent({ review, fact });
            case "overridden":
                return new ReviewOverriddenEvent({ review, fact });
        }
    }
}

export const ReviewSaver = ReviewSaverAbstraction.createImplementation({
    implementation: ReviewSaverImpl,
    dependencies: [
        ReviewRepository,
        [ReviewTargetSync, { multiple: true }],
        EventPublisher,
        AssignmentRepository,
        Logger,
        ReviewTaskAbortService,
        ReviewNotificationQueue
    ]
});
