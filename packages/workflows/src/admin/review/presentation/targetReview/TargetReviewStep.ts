import type { ReviewStep } from "~/admin/review/domain/types.js";
import type { Review } from "~/admin/review/domain/types.js";
import { StepState } from "~/shared/review/StepState.js";
import { ReviewTime } from "~/admin/review/presentation/time/ReviewTime.js";
import type { ReviewContentNoticeVm } from "./abstractions.js";

export class TargetReviewStep {
    private constructor(private readonly step: ReviewStep) {}

    static of(step: ReviewStep): TargetReviewStep {
        return new TargetReviewStep(step);
    }

    isRunning(): boolean {
        const step = this.step;
        return (
            step.state === StepState.InReview && step.owner !== null && step.owner.type !== "user"
        );
    }

    startedAt(): string | null {
        const step = this.step;
        if (step.startedOn === null) {
            return null;
        }
        const started = new Date(step.startedOn);
        if (Number.isNaN(started.getTime())) {
            return null;
        }
        return ReviewTime.fromDate(started).timeOfDay();
    }

    runMessage(): string | null {
        const step = this.step;
        if (step.state === StepState.Failed) {
            const reason = step.comment ? step.comment.trim() : "";
            if (reason === "") {
                return `${step.title} failed.`;
            }
            return `${step.title} failed: ${reason}`;
        }

        if (!this.isRunning()) {
            return null;
        }
        const startedAt = this.startedAt();
        if (startedAt === null) {
            return null;
        }
        return `${step.title} is running.`;
    }

    tagTooltip(): string | null {
        const step = this.step;
        if (step.state === StepState.Failed) {
            return `${step.title} failed. The requester or an operator can restart it.`;
        }

        if (!this.isRunning()) {
            return null;
        }
        const startedAt = this.startedAt();
        if (startedAt === null) {
            return null;
        }
        return `${step.title} is running since ${startedAt}.`;
    }

    rejectionText(): string {
        const step = this.step;
        const comment = step.comment ? step.comment.trim() : "";
        if (comment === "") {
            return `Rejected at ${step.title}.`;
        }

        return `Rejected at ${step.title}: “${comment}”`;
    }

    ownerLabel(): string {
        const step = this.step;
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

        const names = this.teamNames();
        if (names === "") {
            return "Team pool";
        }
        return `Team pool (${names})`;
    }

    teamNames(): string {
        const step = this.step;
        return step.candidateTeams.map(team => team.name).join(", ");
    }

    contentNotice(): ReviewContentNoticeVm {
        const step = this.step;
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
            if (!TargetReviewStep.of(step).isRunning()) {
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
