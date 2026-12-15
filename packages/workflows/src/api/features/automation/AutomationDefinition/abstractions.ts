import { createAbstraction } from "@webiny/feature/api";
import type { ZodType } from "zod";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { ReviewStep } from "~/api/domain/review/types.js";

export type AutomationOutcome = AutomationDecisionOutcome | AutomationContinueOutcome;

export interface AutomationDecisionOutcome {
    type: "approved" | "rejected";
    comment?: string;
}

export interface AutomationContinueOutcome {
    type: "continue";
    wait?: number;
    state?: Record<string, unknown>;
}

export interface AutomationRunParams<TSettings = unknown> {
    settings: TSettings;
    review: ReviewData;
    step: ReviewStep;
    iteration: number;
    state: Record<string, unknown> | null;
}

export interface IAutomationDefinition<TSettings = unknown> {
    readonly id: string;
    readonly name: string;
    readonly models: string[];
    readonly settingsSchema: ZodType<TSettings>;
    readonly keySetting?: string;
    readonly maxIterations?: number;
    run(params: AutomationRunParams<TSettings>): Promise<AutomationOutcome>;
}

export const AutomationDefinition =
    createAbstraction<IAutomationDefinition>("AutomationDefinition");

export namespace AutomationDefinition {
    export type Interface<TSettings = unknown> = IAutomationDefinition<TSettings>;
    export type Outcome = AutomationOutcome;
    export type DecisionOutcome = AutomationDecisionOutcome;
    export type ContinueOutcome = AutomationContinueOutcome;
    export type RunParams<TSettings = unknown> = AutomationRunParams<TSettings>;
}
