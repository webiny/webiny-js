import { Logger } from "@webiny/api-core/features/logger/index.js";
import { isCmsNamespace } from "@webiny/api-headless-cms-workflows/utils/appName.js";
import type { ReviewData } from "@webiny/api-workflows/domain/review/types.js";
import { ActivityActor } from "~/api/domain/ActivityActor.js";
import { CorrelationId } from "~/api/domain/CorrelationId.js";
import { EntryTarget } from "~/api/domain/EntryTarget.js";
import type { ActivitySubject } from "~/api/domain/types.js";
import { ActivityWriter } from "~/api/features/writeActivity/index.js";
import { ReviewActivityRecorder as Abstraction } from "./abstractions.js";

/**
 * Turns a review fact into a record on the entry under review.
 *
 * Each fact names its step and its actor, so nothing is inferred from the steps' states. The
 * review's `targetId` is the entry id and `targetRevisionId` the revision under review, so a review
 * record groups with the saves of that revision.
 *
 * Website Builder reviews are out of scope: they are skipped with a log line, so the gap is
 * visible in a deployment rather than looking like capture that never fires.
 */
class ReviewActivityRecorderImpl implements Abstraction.Interface {
    constructor(
        private readonly writer: ActivityWriter.Interface,
        private readonly logger: Logger.Interface
    ) {}

    async record(params: Abstraction.Params): Promise<void> {
        try {
            const { review } = params;

            if (!isCmsNamespace(review.model)) {
                this.logger.info(
                    { action: params.action, model: review.model },
                    "[activity-log] Skipping review activity: only CMS entry reviews are recorded, Website Builder reviews are out of scope."
                );
                return;
            }

            await this.writer.write({
                target: EntryTarget.of({ id: review.targetRevisionId, entryId: review.targetId }),
                action: params.action,
                actor: ActivityActor.fromReviewActor(params.actor),
                correlationId: CorrelationId.ofReviewSave(review.id, review.lastChangedOn),
                subject: this.subjectOf(review, params.stepId),
                hasNote: this.hasNote(params.comment)
            });
        } catch (error) {
            this.logger.error(
                { error, action: params.action, reviewId: params.review?.id },
                "[activity-log] Failed to record a review activity. The review itself was not affected."
            );
        }
    }

    /**
     * The step with its title as it reads now, so an old record stays legible after a rename. A
     * step the review no longer holds is named by its id alone, rather than dropped.
     */
    private subjectOf(review: ReviewData, stepId: string | undefined): ActivitySubject | undefined {
        if (!stepId) {
            return undefined;
        }

        const step = review.steps.find(candidate => candidate.id === stepId);

        return { id: stepId, label: step?.title ?? stepId };
    }

    /** `undefined` for an action that takes no comment, so the record says nothing about one. */
    private hasNote(comment: string | null | undefined): boolean | undefined {
        if (comment === undefined) {
            return undefined;
        }

        return typeof comment === "string" && comment.trim() !== "";
    }
}

export const ReviewActivityRecorder = Abstraction.createImplementation({
    implementation: ReviewActivityRecorderImpl,
    dependencies: [ActivityWriter, Logger]
});
