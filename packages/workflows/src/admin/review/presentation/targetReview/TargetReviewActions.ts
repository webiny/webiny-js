import type { ReviewViewerFlags } from "~/admin/review/domain/types.js";
import type { TargetReviewActionVm } from "./abstractions.js";
import type { TargetReviewActionKind } from "./abstractions.js";

export interface ReviewActionsParams {
    // `null` when there is no active review.
    flags: ReviewViewerFlags | null;
    // The current step of the review; `null` for Request review.
    stepId: string | null;
    canRequest: boolean;
    // Why Request review is blocked right now, `null` when it is not.
    requestBlockReason: string | null;
}

export interface SplitReviewActions {
    buttons: TargetReviewActionVm[];
    menu: TargetReviewActionVm[];
}

export class TargetReviewActions {
    // The actions that live in the overflow menu next to the buttons, on the bar and in the drawer.
    private static readonly OVERFLOW_KINDS: TargetReviewActionKind[] = ["cancel", "reassign"];

    /*
     * The actions of the bar and the drawer footer: README 6 labels and icons, ordered ghost,
     * tertiary, secondary, primary. Only server flags decide what is offered (D5, D54).
     */
    static of(params: ReviewActionsParams): TargetReviewActionVm[] {
        const { flags, stepId, canRequest, requestBlockReason } = params;
        const actions: TargetReviewActionVm[] = [];

        if (flags === null) {
            if (canRequest) {
                actions.push({
                    kind: "request",
                    label: "Request review",
                    icon: "send",
                    stepId: null,
                    emphasis: "primary",
                    disabledReason: requestBlockReason
                });
            }
            return actions;
        }

        if (flags.canCancel) {
            actions.push({
                kind: "cancel",
                label: "Cancel review",
                icon: "block",
                stepId,
                emphasis: "ghost",
                disabledReason: null
            });
        }
        if (flags.canReassign) {
            actions.push({
                kind: "reassign",
                label: "Reassign",
                icon: "swap_horiz",
                stepId,
                emphasis: "tertiary",
                disabledReason: null
            });
        }
        if (flags.canReject) {
            actions.push({
                kind: "reject",
                label: "Reject",
                icon: "close",
                stepId,
                emphasis: "secondary",
                disabledReason: null
            });
        }
        if (flags.canTakeOver) {
            actions.push({
                kind: "takeOver",
                label: "Take over",
                icon: "front_hand",
                stepId,
                emphasis: "secondary",
                disabledReason: null
            });
        }
        if (flags.canStart) {
            actions.push({
                kind: "start",
                label: "Start",
                icon: "play_arrow",
                stepId,
                emphasis: "primary",
                disabledReason: null
            });
        }
        if (flags.canApprove) {
            actions.push({
                kind: "approve",
                label: "Approve",
                icon: "check",
                stepId,
                emphasis: "primary",
                disabledReason: null
            });
        }
        if (flags.canRestart) {
            actions.push({
                kind: "restart",
                label: "Restart",
                icon: "refresh",
                stepId,
                emphasis: "secondary",
                disabledReason: null
            });
        }

        return actions;
    }

    // Cancel review and Reassign go into the overflow menu; every other action stays a button.
    static split(actions: TargetReviewActionVm[]): SplitReviewActions {
        return {
            buttons: actions.filter(
                action => !TargetReviewActions.OVERFLOW_KINDS.includes(action.kind)
            ),
            menu: actions.filter(action => TargetReviewActions.OVERFLOW_KINDS.includes(action.kind))
        };
    }
}
