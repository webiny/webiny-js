import { Review } from "./Review.js";
import { type ReviewActorCheckParams } from "./Review.js";
import type { ReviewData } from "./types.js";
import type { ReviewPermissionViewer } from "./types.js";
import type { ReviewTargetAccess } from "./types.js";
import type { ReviewViewerFlags } from "./types.js";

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

    canCancel(review: ReviewData): boolean {
        if (this.viewer.permissions.reassign) {
            return true;
        }
        return Review.fromData(review).isRequestedBy(this.viewer.actor);
    }

    canRestart(review: ReviewData): boolean {
        if (this.viewer.permissions.reassign) {
            return true;
        }
        return Review.fromData(review).isRequestedBy(this.viewer.actor);
    }

    canReassign(): boolean {
        return this.viewer.permissions.reassign;
    }

    canViewStepRun(): boolean {
        return this.viewer.permissions.editor || this.viewer.permissions.reassign;
    }

    flagsFor(data: ReviewData, teamIds: string[]): ReviewViewerFlags {
        const review = Review.fromData(data);
        const canCancel = review.checkCancel().isOk() && this.canCancel(data);

        const stepId = review.actionableStepId;
        if (!stepId) {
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
