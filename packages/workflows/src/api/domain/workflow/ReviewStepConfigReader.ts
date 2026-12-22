import { REVIEW_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { reviewStepConfigSchema } from "./reviewStepConfigSchema.js";
import type { ReviewStepConfig } from "./types.js";
import type { ReviewStepConfigProblem } from "./types.js";
import type { WorkflowStep } from "./types.js";

export interface RuleWithoutTarget {
    ruleId: string | null;
}

type UnknownRecord = Record<string, unknown>;

export class ReviewStepConfigReader {
    static parse(config: unknown): ReviewStepConfig | null {
        const result = reviewStepConfigSchema.safeParse(config);
        return result.success ? result.data : null;
    }

    static problemIn(config: ReviewStepConfig): ReviewStepConfigProblem | null {
        if (config.teams.length === 0) {
            return { type: "noTeams" };
        }
        const ruleIds = new Set<string>();
        for (const rule of config.assignment.rules) {
            if (ruleIds.has(rule.id)) {
                return { type: "duplicateRuleId", ruleId: rule.id };
            }
            ruleIds.add(rule.id);
        }
        for (const rule of config.assignment.rules) {
            if (rule.target.type === "team" && !config.teams.includes(rule.target.id)) {
                return { type: "teamTargetOutsideTeams", ruleId: rule.id };
            }
        }
        return null;
    }

    static ruleWithoutTarget(config: unknown): RuleWithoutTarget | null {
        if (!ReviewStepConfigReader.isRecord(config)) {
            return null;
        }
        const assignment = config.assignment;
        if (!ReviewStepConfigReader.isRecord(assignment)) {
            return null;
        }
        const rules = Array.isArray(assignment.rules) ? assignment.rules : [];
        for (const rule of rules) {
            if (
                ReviewStepConfigReader.isRecord(rule) &&
                !ReviewStepConfigReader.isRecord(rule.target)
            ) {
                const ruleId = typeof rule.id === "string" && rule.id !== "" ? rule.id : null;
                return { ruleId };
            }
        }
        return null;
    }

    static allowsReviewerPick(step: WorkflowStep): boolean {
        if (step.type !== REVIEW_STEP_TYPE) {
            return false;
        }
        const config = ReviewStepConfigReader.parse(step.config);
        return config?.assignment.allowManualPick === true;
    }

    static ruleIdDuplicateMessage(stepTitle: string | null, ruleId: string): string {
        if (stepTitle === null) {
            return `Two routing rules have the same ID "${ruleId}".`;
        }
        return `Two routing rules in step "${stepTitle}" have the same ID "${ruleId}".`;
    }

    static ruleTargetMissingMessage(stepTitle: string | null): string {
        if (stepTitle === null) {
            return "Every routing rule needs a target.";
        }
        return `Every routing rule in step "${stepTitle}" needs a target.`;
    }

    private static isRecord(value: unknown): value is UnknownRecord {
        return typeof value === "object" && value !== null && !Array.isArray(value);
    }
}
