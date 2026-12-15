import type { Review } from "~/admin/review/domain/types.js";
import type { ReviewStep } from "~/admin/review/domain/types.js";
import type { ReviewViewerFlags } from "~/admin/review/domain/types.js";
import type { TargetReviewFailureKind } from "./abstractions.js";
import type { TargetReviewStatus } from "./abstractions.js";
import { NO_ACCESS_MESSAGE } from "../noAccessMessage.js";
import { TargetReviewFacts } from "~/admin/review/presentation/targetReview/TargetReviewFacts.js";
import { TargetReviewStep } from "~/admin/review/presentation/targetReview/TargetReviewStep.js";
import { ReviewState } from "~/shared/review/ReviewState.js";
import { StepState } from "~/shared/review/StepState.js";

export interface ReviewMessageParams {
    status: TargetReviewStatus;
    failureKind: TargetReviewFailureKind | null;
    review: Review | null;
    flags: ReviewViewerFlags | null;
    isPublished: boolean;
    isUnpublished: boolean;
    // The viewer may publish this review by force, so the bar does not say publishing is locked.
    isForcePublish: boolean;
    // The ids of the viewer's own teams (`Identity.teams`), for the QBZ-25 wording (R232, R247).
    viewerTeamIds: string[];
}

export interface ReviewMessage {
    message: string;
    lockText: string | null;
}

export class TargetReviewMessage {
    private static readonly NO_REVIEW: ReviewMessage = {
        message: "This content needs a review before it can be published.",
        lockText: "Publishing needs an approved review."
    };

    private static readonly NO_REVIEW_FORCE_PUBLISH: ReviewMessage = {
        message: "This content needs a review before it can be published.",
        lockText: "You can force publish without an approved review."
    };

    private static readonly LEGACY_PUBLISHED: ReviewMessage = {
        message: "This revision was published without a review.",
        lockText: "Create a new revision to change it."
    };

    private static readonly LOCK_IN_REVIEW =
        "Editing, publishing and moving are locked while this revision is in review.";

    private static readonly LOCK_IN_REVIEW_FORCE_PUBLISH =
        "Editing and moving are locked while this revision is in review.";

    private static readonly LOCK_APPROVED =
        "Editing is locked. To make changes, create a new revision; it needs a new review.";

    private static readonly LOCK_OVERRIDDEN =
        "Editing is locked. To make changes, create a new revision; it needs a new review.";

    private static readonly LOCK_REJECTED =
        "This revision is locked. Create a new revision to fix it, then request a new review.";

    /*
     * The bar's message and lock text (README 6, R225, R226, R232, R263). Pure. A running step reads
     * "{Step} running since {hh:mm}" and a failed one "{Step} failed: {reason}".
     */
    static of(params: ReviewMessageParams): ReviewMessage {
        const {
            status,
            failureKind,
            review,
            flags,
            isPublished,
            isUnpublished,
            isForcePublish,
            viewerTeamIds
        } = params;
        const lockApproved = TargetReviewMessage.LOCK_APPROVED;

        if (status === "loading") {
            return { message: "Loading review status…", lockText: null };
        }

        if (status === "failed") {
            if (failureKind === "noAccess") {
                return { message: NO_ACCESS_MESSAGE, lockText: null };
            }
            return {
                message: "Could not load the review status",
                lockText: "Editing and publishing are unavailable until it loads."
            };
        }

        if (status === "noWorkflow") {
            return { message: "", lockText: null };
        }

        if (status === "none" || review === null || review.state === ReviewState.Cancelled) {
            if (isPublished) {
                return TargetReviewMessage.LEGACY_PUBLISHED;
            }
            if (isForcePublish) {
                return TargetReviewMessage.NO_REVIEW_FORCE_PUBLISH;
            }
            return TargetReviewMessage.NO_REVIEW;
        }

        if (review.state === ReviewState.Approved) {
            if (isPublished) {
                return { message: "Approved and published", lockText: lockApproved };
            }
            if (isUnpublished) {
                return {
                    message: "Approved and unpublished. Publishing again needs no new review.",
                    lockText: lockApproved
                };
            }
            return { message: "Every step approved. Ready to publish.", lockText: lockApproved };
        }

        if (review.state === ReviewState.Overridden) {
            // The state tag already reads "Force published", so the message says who and what.
            const name = review.overriddenBy ? review.overriddenBy.displayName.trim() : "";
            let message = "Published without an approved review.";
            if (name !== "") {
                message = `Published by ${name} without an approved review.`;
            }
            return { message, lockText: TargetReviewMessage.LOCK_OVERRIDDEN };
        }

        if (review.state === ReviewState.Rejected) {
            const display = TargetReviewFacts.displayStep(review);
            if (!display) {
                return { message: "Rejected", lockText: TargetReviewMessage.LOCK_REJECTED };
            }
            const rejection = TargetReviewStep.rejectionText(display.step);
            return { message: rejection, lockText: TargetReviewMessage.LOCK_REJECTED };
        }

        return TargetReviewMessage.getInProgressMessage(
            review,
            flags,
            viewerTeamIds,
            isForcePublish
        );
    }

    /*
     * The viewer's own teams among the step's candidate teams joined with " and " (QBZ-25); a viewer
     * outside them gets every candidate team joined with ", " (R232).
     */
    private static getPoolNames(step: ReviewStep, viewerTeamIds: string[]): string {
        const own = step.candidateTeams.filter(team => viewerTeamIds.includes(team.id));
        if (own.length > 0) {
            return own.map(team => team.name).join(" and ");
        }
        return TargetReviewStep.teamNames(step);
    }

    private static getInProgressMessage(
        review: Review,
        flags: ReviewViewerFlags | null,
        viewerTeamIds: string[],
        isForcePublish: boolean
    ): ReviewMessage {
        let lockInReview = TargetReviewMessage.LOCK_IN_REVIEW;
        if (isForcePublish) {
            lockInReview = TargetReviewMessage.LOCK_IN_REVIEW_FORCE_PUBLISH;
        }
        const display = TargetReviewFacts.displayStep(review);
        if (!display) {
            return { message: "Review in progress", lockText: lockInReview };
        }

        const step = display.step;
        if (step.state === StepState.Awaiting && step.owner === null) {
            const names = TargetReviewMessage.getPoolNames(step, viewerTeamIds);
            if (names === "") {
                return { message: "Waiting in the team pool.", lockText: lockInReview };
            }
            return { message: `Waiting in the ${names} team pool.`, lockText: lockInReview };
        }

        // A running or failed step says so, before any owner wording (R263).
        const runMessage = TargetReviewStep.runMessage(step);
        if (runMessage !== null) {
            return { message: runMessage, lockText: lockInReview };
        }

        if (step.owner === null) {
            return { message: "Review in progress", lockText: lockInReview };
        }

        // Approving is owner-only on the server, so the flag tells us the viewer owns the step.
        if (flags && flags.canApprove) {
            return { message: "You are reviewing this step.", lockText: lockInReview };
        }

        const ownerLabel = TargetReviewStep.ownerLabel(step);
        return { message: `${ownerLabel} is reviewing this step.`, lockText: lockInReview };
    }
}
