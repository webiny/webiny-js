import type { ReviewStep } from "~/admin/review/domain/types.js";
import type { Review } from "~/admin/review/domain/types.js";
import { StepState } from "~/shared/review/StepState.js";
import { ReviewTime } from "~/admin/review/presentation/time/ReviewTime.js";
import type { ReviewContentNoticeVm } from "./abstractions.js";

export class TargetReviewStep {
    /*
     * A step is running when it is in review and its owner is not a person, that is an AI or an
     * automation (R263). There is no separate `running` state on the server. Pure.
     */
    static isRunning(step: ReviewStep): boolean {
        return (
            step.state === StepState.InReview && step.owner !== null && step.owner.type !== "user"
        );
    }

    /*
     * The "hh:mm" the current attempt of a step started at, in the viewer's timezone; `null` without
     * a start time or with an unparsable one. Pure.
     */
    static startedAt(step: ReviewStep): string | null {
        if (step.startedOn === null) {
            return null;
        }
        const started = new Date(step.startedOn);
        if (Number.isNaN(started.getTime())) {
            return null;
        }
        return ReviewTime.timeOfDay(started);
    }

    /*
     * What the bar and the progress popover say about a running or failed step (R263, R264):
     * "{Step} is running.", "{Step} failed: {reason}" and, without a reason, "{Step} failed."
     * (`reason` is the step comment). `null` for every other step, and for a running step without a
     * usable start time. Pure.
     */
    static runMessage(step: ReviewStep): string | null {
        if (step.state === StepState.Failed) {
            const reason = step.comment ? step.comment.trim() : "";
            if (reason === "") {
                return `${step.title} failed.`;
            }
            return `${step.title} failed: ${reason}`;
        }

        if (!TargetReviewStep.isRunning(step)) {
            return null;
        }
        const startedAt = TargetReviewStep.startedAt(step);
        if (startedAt === null) {
            return null;
        }
        return `${step.title} is running.`;
    }

    /*
     * The hover text of a step tag (R264): running "{Step} is running since {hh:mm}.", failed
     * "{Step} failed. The requester or an operator can restart it.". `null` for every other step, and
     * for a running step without a usable start time. Pure.
     */
    static tagTooltip(step: ReviewStep): string | null {
        if (step.state === StepState.Failed) {
            return `${step.title} failed. The requester or an operator can restart it.`;
        }

        if (!TargetReviewStep.isRunning(step)) {
            return null;
        }
        const startedAt = TargetReviewStep.startedAt(step);
        if (startedAt === null) {
            return null;
        }
        return `${step.title} is running since ${startedAt}.`;
    }

    /*
     * "Rejected at {step}: “{comment}”", the comment in full (the bar wraps it); without a comment
     * "Rejected at {step}." and never a "by" (R216, QBZ-83 as ruled).
     */
    static rejectionText(step: ReviewStep): string {
        const comment = step.comment ? step.comment.trim() : "";
        if (comment === "") {
            return `Rejected at ${step.title}.`;
        }

        return `Rejected at ${step.title}: “${comment}”`;
    }

    /*
     * Who holds a step, as the bar, the popover and the drawer name them. AI and automation owners
     * are named by the step title, never by a model or an automation (R216, QBZ-79).
     */
    static ownerLabel(step: ReviewStep): string {
        const owner = step.owner;
        if (owner) {
            if (owner.type !== "user") {
                return step.title;
            }
            const name = owner.displayName.trim();
            if (name === "") {
                return "A user";
            }
            return name;
        }

        if (step.state === StepState.Pending) {
            return "Not reached yet";
        }

        const names = TargetReviewStep.teamNames(step);
        if (names === "") {
            return "Team pool";
        }
        return `Team pool (${names})`;
    }

    // The names of the step's candidate teams joined with ", "; empty when none resolved (R232).
    static teamNames(step: ReviewStep): string {
        return step.candidateTeams.map(team => team.name).join(", ");
    }

    /*
     * The "Content updated by {step}" notice (R262, QBZ-56): `auto_awesome` for an AI owner, `bolt`
     * for an automation. Pure.
     */
    static contentNotice(step: ReviewStep): ReviewContentNoticeVm {
        const text = `Content updated by ${step.title}. The editor loaded the latest version.`;
        if (step.owner !== null && step.owner.type === "ai") {
            return { text, icon: "auto_awesome" };
        }
        return { text, icon: "bolt" };
    }

    /*
     * The step that was running (an AI or automation owner, `inReview`) in the previous load and is
     * present in the next load but not `inReview` any more: it finished, failed or was rejected, so
     * the content may have changed (R262). Returns the step as it was in the previous load, or `null`.
     * The first load has no previous review. Pure.
     */
    static finishedAutomated(previous: Review | null, next: Review | null): ReviewStep | null {
        if (previous === null || next === null) {
            return null;
        }

        for (const step of previous.steps) {
            if (!TargetReviewStep.isRunning(step)) {
                continue;
            }
            const current = next.steps.find(candidate => candidate.id === step.id);
            if (current !== undefined && current.state !== StepState.InReview) {
                return step;
            }
        }
        return null;
    }
}
