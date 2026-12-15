import { Review, type ReviewActorCheckParams } from "./Review.js";
import type {
    ReviewData,
    ReviewPermissionViewer,
    ReviewTargetAccess,
    ReviewViewerFlags
} from "./types.js";

export class ReviewViewerPolicy {
    private static readonly NONE: ReviewViewerFlags = {
        canStart: false,
        canTakeOver: false,
        canApprove: false,
        canReject: false,
        canCancel: false,
        canReassign: false,
        canRestart: false
    };

    private constructor(private readonly viewer: ReviewPermissionViewer) {}

    static for(viewer: ReviewPermissionViewer): ReviewViewerPolicy {
        return new ReviewViewerPolicy(viewer);
    }

    // The requesting user, or a viewer with `reassign` (full access included). Permission only:
    // the review's state is not read. AI and automation actors carry the requester's id but are
    // not the requester.
    canCancel(review: ReviewData): boolean {
        if (this.viewer.permissions.reassign) {
            return true;
        }
        return Review.fromData(review).isRequestedBy(this.viewer.actor);
    }

    // Same rule as cancel: the requesting user, or a viewer with `reassign`. Permission only.
    canRestart(review: ReviewData): boolean {
        if (this.viewer.permissions.reassign) {
            return true;
        }
        return Review.fromData(review).isRequestedBy(this.viewer.actor);
    }

    // A viewer with `reassign` (full access included). Permission only.
    canReassign(): boolean {
        return this.viewer.permissions.reassign;
    }

    // A viewer with `editor` or `reassign` (full access sets both). Permission only.
    canViewStepRun(): boolean {
        return this.viewer.permissions.editor || this.viewer.permissions.reassign;
    }

    // A flag is true exactly when the transition would pass the aggregate's own checks. Cancel,
    // reassign and restart add the permission-only rules the app wrappers also authorize with.
    flagsFor(data: ReviewData, teamIds: string[]): ReviewViewerFlags {
        const review = Review.fromData(data);
        const canCancel = review.checkCancel().isOk() && this.canCancel(data);

        const stepId = review.actionableStepId;
        if (!stepId) {
            // Every step is approved: nothing is left to act on.
            return {
                ...ReviewViewerPolicy.NONE,
                canCancel
            };
        }

        const params: ReviewActorCheckParams = {
            stepId,
            actor: this.viewer.actor,
            actorTeamIds: teamIds
        };
        return {
            canStart: review.checkStart(params).isOk(),
            canTakeOver: review.checkTakeOver(params).isOk(),
            canApprove: review.checkApprove(params).isOk(),
            canReject: review.checkReject(params).isOk(),
            canCancel,
            canReassign: this.canReassign() && review.checkReassign({ stepId }).isOk(),
            canRestart: this.canRestart(data) && review.checkRestart({ stepId }).isOk()
        };
    }

    // ANDs the app wrapper's target read access into every viewer flag: without read access
    // nothing is allowed.
    static withTargetAccess(
        flags: ReviewViewerFlags,
        access: ReviewTargetAccess
    ): ReviewViewerFlags {
        if (!access.canRead) {
            return { ...ReviewViewerPolicy.NONE };
        }
        return { ...flags };
    }
}
