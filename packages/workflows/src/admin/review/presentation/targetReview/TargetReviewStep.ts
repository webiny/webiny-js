import type { ReviewStep } from "~/admin/review/domain/types.js";
import type { Review } from "~/admin/review/domain/types.js";
import { StepState } from "~/shared/review/StepState.js";
import { ReviewTime } from "~/admin/review/presentation/time/ReviewTime.js";
import type { ReviewContentNoticeVm } from "./abstractions.js";

export class TargetReviewStep {
    static isRunning(step: ReviewStep): boolean {
        return (
            step.state === StepState.InReview && step.owner !== null && step.owner.type !== "user"
        );
    }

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

    static rejectionText(step: ReviewStep): string {
        const comment = step.comment ? step.comment.trim() : "";
        if (comment === "") {
            return `Rejected at ${step.title}.`;
        }

        return `Rejected at ${step.title}: “${comment}”`;
    }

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

    static teamNames(step: ReviewStep): string {
        return step.candidateTeams.map(team => team.name).join(", ");
    }

    static contentNotice(step: ReviewStep): ReviewContentNoticeVm {
        const text = `Content updated by ${step.title}. The editor loaded the latest version.`;
        if (step.owner !== null && step.owner.type === "ai") {
            return { text, icon: "auto_awesome" };
        }
        return { text, icon: "bolt" };
    }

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
