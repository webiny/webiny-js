import { ReviewActor } from "~/api/domain/review/ReviewActor.js";
import { ReviewActiveOnTrashError } from "~/api/domain/review/errors.js";
import type { AssignmentSource } from "~/api/domain/assignment/types.js";
import type { ReviewData } from "~/api/domain/review/types.js";
import { NOTIFICATION_COMMENT_MAX_LENGTH } from "./constants.js";
import type { ApprovedMessageParams } from "./types.js";
import type { AssignedMessageParams } from "./types.js";
import type { CancelledMessageParams } from "./types.js";
import type { FailedMessageParams } from "./types.js";
import type { NotificationDetails } from "./types.js";
import type { NotificationMessage } from "./types.js";
import type { PoolReachedMessageParams } from "./types.js";
import type { ReassignedMessageParams } from "./types.js";
import type { RejectedMessageParams } from "./types.js";
import type { TakenOverMessageParams } from "./types.js";

export class NotificationMessages {
    private static readonly STEP_REVIEWER_FOOTER =
        "You get this e-mail because you review this step and it notifies by e-mail.";

    private static readonly REQUESTER_FOOTER =
        "You get this e-mail because you requested this review.";

    private static readonly PREVIOUS_REVIEWER_FOOTER =
        "You get this e-mail because you owned this step.";

    private static readonly NAMED_TEAMS = 2;

    static approved(params: ApprovedMessageParams): NotificationMessage {
        const { contentTitle } = params;
        return {
            title: `“${contentTitle}” was approved`,
            body: "All steps approved. It’s ready to publish.",
            subject: `Approved: ${contentTitle}`,
            text: "Every step approved this revision. It’s ready to publish.",
            linkLabel: "Open content",
            link: "content",
            footer: NotificationMessages.REQUESTER_FOOTER
        };
    }

    static assigned(params: AssignedMessageParams): NotificationMessage {
        const { contentTitle, stepTitle, reason, reassignedBy } = params;
        let why = reason ?? "assigned to you";
        if (reassignedBy !== null) {
            why = `reassigned to you by ${reassignedBy}`;
        }
        return {
            title: `You’re reviewing “${contentTitle}”`,
            body: `${stepTitle} · ${why}`,
            subject: `You’re reviewing: ${contentTitle} (${stepTitle})`,
            text: `You are the owner of ${stepTitle}. Open the content to approve or reject it.`,
            linkLabel: "Open content",
            link: "content",
            footer: NotificationMessages.STEP_REVIEWER_FOOTER
        };
    }

    static cancelled(params: CancelledMessageParams): NotificationMessage {
        const { contentTitle, stepTitle, canceller, reason } = params;
        const title = `The review of “${contentTitle}” was cancelled`;
        const subject = `Review cancelled: ${contentTitle}`;

        if (reason === ReviewActiveOnTrashError.CANCEL_REASON_TRASHED) {
            return {
                title,
                body: `The content was moved to the trash. You no longer need to review ${stepTitle}.`,
                subject,
                text: `The content was moved to the trash, so this review was cancelled. You don’t need to review ${stepTitle} any more.`,
                linkLabel: "Open content",
                link: "content",
                footer: NotificationMessages.PREVIOUS_REVIEWER_FOOTER
            };
        }
        if (reason === ReviewActiveOnTrashError.CANCEL_REASON_DELETED) {
            return {
                title,
                body: `The content was deleted. You no longer need to review ${stepTitle}.`,
                subject,
                text: `The content was deleted, so this review was cancelled. You don’t need to review ${stepTitle} any more.`,
                linkLabel: "Open content",
                link: "content",
                footer: NotificationMessages.PREVIOUS_REVIEWER_FOOTER
            };
        }
        return {
            title,
            body: `Cancelled by ${canceller}. You no longer need to review ${stepTitle}.`,
            subject,
            text: `${canceller} cancelled this review. You don’t need to review ${stepTitle} any more.`,
            linkLabel: "Open content",
            link: "content",
            footer: NotificationMessages.PREVIOUS_REVIEWER_FOOTER
        };
    }

    static failed(params: FailedMessageParams): NotificationMessage {
        const { contentTitle, stepTitle, reason } = params;
        return {
            title: `${stepTitle} failed on “${contentTitle}”`,
            body: `${reason} You can restart the step.`,
            subject: `Step failed: ${contentTitle} (${stepTitle})`,
            text: `${stepTitle} hit a technical error: ${reason} The review is paused at this step until it is restarted.`,
            linkLabel: "View review details",
            link: "reviewDetails",
            footer: NotificationMessages.REQUESTER_FOOTER
        };
    }

    static poolReached(params: PoolReachedMessageParams): NotificationMessage {
        const { contentTitle, stepTitle, requester, teamNames } = params;
        let pool = `the ${teamNames} team pool`;
        if (teamNames === null || teamNames === "") {
            pool = "the team pool";
        }
        return {
            title: `“${contentTitle}” is waiting in ${pool}`,
            body: `${stepTitle} · requested by ${requester}`,
            subject: `Team pool: ${contentTitle} (${stepTitle})`,
            text: `“${stepTitle}” is waiting in ${pool}. Anyone in the team can start it.`,
            linkLabel: "Open content",
            link: "content",
            footer: NotificationMessages.STEP_REVIEWER_FOOTER
        };
    }

    static reassigned(params: ReassignedMessageParams): NotificationMessage {
        const { contentTitle, stepTitle, operator, newOwner } = params;
        return {
            title: `“${contentTitle}” was reassigned to ${newOwner}`,
            body: `${stepTitle} · reassigned by ${operator}. You no longer own this step.`,
            subject: `Reassigned: ${contentTitle} (${stepTitle})`,
            text: `${operator} reassigned this step to ${newOwner}. You don’t need to review it any more.`,
            linkLabel: "View review details",
            link: "reviewDetails",
            footer: NotificationMessages.PREVIOUS_REVIEWER_FOOTER
        };
    }

    static rejected(params: RejectedMessageParams): NotificationMessage {
        const { contentTitle, stepTitle, decider } = params;
        let comment = "";
        if (params.comment !== null) {
            comment = NotificationMessages.clampComment(params.comment);
        }
        if (comment === "") {
            let line = `Rejected at ${stepTitle} by ${decider}. Create a new revision to fix it, then request a new review.`;
            if (decider === stepTitle) {
                line = `Rejected at ${stepTitle}. Create a new revision to fix it, then request a new review.`;
            }
            return {
                title: `“${contentTitle}” was rejected at ${stepTitle}`,
                body: line,
                subject: `Rejected: ${contentTitle} (${stepTitle})`,
                text: line,
                linkLabel: "Open content",
                link: "content",
                footer: NotificationMessages.REQUESTER_FOOTER
            };
        }
        return {
            title: `“${contentTitle}” was rejected at ${stepTitle}`,
            body: `${decider}: “${comment}”. Create a new revision to fix it.`,
            subject: `Rejected: ${contentTitle} (${stepTitle})`,
            text: `${decider} rejected this revision at ${stepTitle}: “${comment}”. Create a new revision, fix it and request a new review.`,
            linkLabel: "Open content",
            link: "content",
            footer: NotificationMessages.REQUESTER_FOOTER
        };
    }

    static takenOver(params: TakenOverMessageParams): NotificationMessage {
        const { contentTitle, stepTitle, taker } = params;
        return {
            title: `${taker} took over ${stepTitle} on “${contentTitle}”.`,
            body: "You no longer own this step.",
            subject: `Taken over: ${contentTitle} (${stepTitle})`,
            text: `${taker} took over ${stepTitle} on “${contentTitle}”. You don’t need to review it any more.`,
            linkLabel: "Open content",
            link: "content",
            footer: NotificationMessages.PREVIOUS_REVIEWER_FOOTER
        };
    }

    static details(review: ReviewData, stepId: string | null): NotificationDetails | undefined {
        const index = stepId === null ? -1 : review.steps.findIndex(item => item.id === stepId);
        const step = review.steps[index];
        if (index < 0 || !step) {
            return undefined;
        }
        const contentType = review.targetContext.contentTypeName?.trim() || null;
        return {
            contentType,
            contentTitle: review.title,
            stepNumber: index + 1,
            stepCount: review.steps.length,
            stepTitle: step.title,
            requester: ReviewActor.from(review.createdBy).nameIn(step.title)
        };
    }

    static assignmentReason(
        source: AssignmentSource | null | undefined,
        requesterName: string
    ): string {
        switch (source) {
            case "picked":
                return `picked by ${requesterName}`;
            case "rule":
                return "assigned by a routing rule";
            case "roundRobin":
                return "assigned by round-robin";
            case "leastLoaded":
                return "assigned by least-loaded";
            default:
                return "assigned to you";
        }
    }

    static joinTeamNames(names: string[]): string {
        const named = NotificationMessages.NAMED_TEAMS;
        const items = names.map(name => name.trim()).filter(name => name !== "");
        if (items.length <= 1) {
            return items[0] ?? "";
        }
        if (items.length === named) {
            return `${items[0]} and ${items[1]}`;
        }
        const rest = items.length - named;
        return `${items.slice(0, named).join(", ")} and ${rest} more`;
    }

    // Content and step titles are user content: a line break must not become a header.
    static toSingleLine(value: string): string {
        return value.replace(/\s+/g, " ").trim();
    }

    private static clampComment(comment: string): string {
        const trimmed = comment.trim();
        const characters = Array.from(trimmed);
        if (characters.length <= NOTIFICATION_COMMENT_MAX_LENGTH) {
            return trimmed;
        }
        const kept = characters.slice(0, NOTIFICATION_COMMENT_MAX_LENGTH - 1).join("");
        return `${kept.trimEnd()}…`;
    }
}
