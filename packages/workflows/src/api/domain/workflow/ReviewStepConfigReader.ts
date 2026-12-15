import { REVIEW_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { reviewStepConfigSchema } from "./reviewStepConfigSchema.js";
import type { ReviewStepConfig, ReviewStepConfigProblem, WorkflowStep } from "./types.js";

export interface RuleWithoutTarget {
    /** The rule's id; null when the rule has none. */
    ruleId: string | null;
}

type UnknownRecord = Record<string, unknown>;

export class ReviewStepConfigReader {
    // Parses a stored review step config; `null` when it does not match the schema.
    static parse(config: unknown): ReviewStepConfig | null {
        const result = reviewStepConfigSchema.safeParse(config);
        return result.success ? result.data : null;
    }

    // The first problem of a parsed review step config, or null when it is valid: no teams, two
    // rules with the same id, or a rule whose team target is not one of the step's teams. Shared by
    // save (`WorkflowValidator`) and the inspector. User targets need a lookup, so
    // `StoreWorkflowUseCase` checks them.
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

    // The first routing rule of a raw review step config that is an object without an object
    // `target`. Runs on the config as received, before the schema, because the schema reports the
    // same rule by index and without its id. A rule that is not an object is left to the schema.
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

    // `canPick` for one step at submit: a review step whose config allows a manual pick. Computed
    // from the workflow alone. The request-time conditions (write access to the target; which
    // users may be picked) belong to the app wrappers (request) and to routing, which validates
    // the pick when the step is reached.
    static allowsReviewerPick(step: WorkflowStep): boolean {
        if (step.type !== REVIEW_STEP_TYPE) {
            return false;
        }
        const config = ReviewStepConfigReader.parse(step.config);
        return config?.assignment.allowManualPick === true;
    }

    // Two rules of a step share an id. Save names the step; the inspector has only the config and
    // no step title, so it passes `null`.
    static ruleIdDuplicateMessage(stepTitle: string | null, ruleId: string): string {
        if (stepTitle === null) {
            return `Two routing rules have the same ID "${ruleId}".`;
        }
        return `Two routing rules in step "${stepTitle}" have the same ID "${ruleId}".`;
    }

    // A rule without a target. Save names the step; the inspector has only the config and no step
    // title, so it passes `null`.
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
