import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import type { EditorActor } from "~/admin/editor/domain/types.js";
import type { EditorStep } from "~/admin/editor/domain/types.js";
import type { EditorWorkflow } from "~/admin/editor/domain/types.js";
import type { EditorWorkflowInput } from "~/admin/editor/domain/types.js";
import type { EditorStepPatch } from "./EditorStepPatch.js";
import { EditorStepDraft } from "./EditorStepDraft.js";
import { createJsonSchemaValidator } from "@webiny/app-admin/features/formModel/jsonSchema/createJsonSchemaValidator.js";
import { StepColourRules } from "~/admin/editor/domain/StepColourRules.js";
import { AI_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { AUTOMATION_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { REVIEW_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import type { AutomationDefinition } from "~/admin/editor/domain/types.js";
import { SettingsSchema } from "./SettingsSchema.js";
import { AiConfig } from "./AiConfig.js";
import { AutomationConfig } from "./AutomationConfig.js";
import { StepAssignment } from "./assignment/StepAssignment.js";
import { ReviewConfig } from "./ReviewConfig.js";
import { RoutingRuleList } from "./rules/RoutingRuleList.js";
import type { RuleReferences } from "./rules/RuleReferences.js";
import type { StepFieldError } from "./StepFieldError.js";
import type { StepValidationErrors } from "./StepFieldError.js";
import type { WorkflowDraftErrors } from "./StepFieldError.js";

export interface NewDraftParams {
    id: string;
    name: string;
    models: string[];
}

/*
 * The workflow being edited (R276). The presenter owns the one instance and never lets it reach a
 * component (R234). `baseline` is the loaded workflow; `null` while a draft is open means a draft
 * that was never saved (Create workflow, Save as new), which is dirty from the start. `steps` is
 * replaced, never mutated, and observed by reference so a step's untyped `config` never becomes a
 * MobX proxy.
 */
export interface ValidateWorkflowDraftParams {
    name: string;
    steps: EditorStep[];
    automations: AutomationDefinition[];
    // False when the AI editor does not exist: an AI step is then read-only and never blocks Save.
    aiEditable: boolean;
    // What is resolved for the references of the rules (R298).
    references: RuleReferences;
    // False while the `review` step type is unavailable (teams off): a People step is read-only and never blocks Save (R304).
    reviewAvailable: boolean;
    // The loaded steps (empty for a draft never saved): a colour a step was loaded with is never flagged.
    baselineSteps: EditorStep[];
}

export class WorkflowDraft {
    private open = false;
    private baseline: EditorWorkflow | null = null;
    private _id = "";
    private _name = "";
    private _models: string[] = [];
    private _steps: EditorStep[] = [];

    constructor() {
        makeAutoObservable<WorkflowDraft, "baseline" | "_models" | "_steps">(this, {
            baseline: observableRef,
            _models: observableRef,
            _steps: observableRef
        });
    }

    get isOpen(): boolean {
        return this.open;
    }

    get isNew(): boolean {
        return this.open && this.baseline === null;
    }

    get id(): string {
        return this._id;
    }

    get name(): string {
        return this._name;
    }

    get models(): string[] {
        return this._models;
    }

    get steps(): EditorStep[] {
        return this._steps;
    }

    // The loaded string, sent back unchanged (Review Focus 1); null for a draft never saved.
    get savedOn(): string | null {
        return this.baseline === null ? null : this.baseline.savedOn;
    }

    // Who created the loaded workflow and when; null for a draft never saved.
    get createdBy(): EditorActor | null {
        return this.baseline === null ? null : this.baseline.createdBy;
    }

    get createdOn(): string | null {
        return this.baseline === null ? null : this.baseline.createdOn;
    }

    get isDirty(): boolean {
        if (!this.open) {
            return false;
        }
        if (this.baseline === null) {
            return true;
        }
        if (this._name !== this.baseline.name) {
            return true;
        }
        return !WorkflowDraft.isEqualJson(this._steps, this.baseline.steps);
    }

    // The loaded steps; empty for a draft never saved.
    get baselineSteps(): EditorStep[] {
        return this.baseline === null ? [] : this.baseline.steps;
    }

    getBaselineStep(stepId: string): EditorStep | null {
        if (this.baseline === null) {
            return null;
        }
        const step = this.baseline.steps.find(item => item.id === stepId);
        return step ?? null;
    }

    reset(workflow: EditorWorkflow | null): void {
        if (workflow === null) {
            this.open = false;
            this.baseline = null;
            this._id = "";
            this._name = "";
            this._models = [];
            this._steps = [];
            return;
        }
        this.open = true;
        this.baseline = workflow;
        this._id = workflow.id;
        this._name = workflow.name;
        this._models = [...workflow.models];
        // The steps are shared with the baseline: never mutate a step in place.
        this._steps = [...workflow.steps];
    }

    startNew(params: NewDraftParams): void {
        this.open = true;
        this.baseline = null;
        this._id = params.id;
        this._name = params.name;
        this._models = [...params.models];
        this._steps = [];
    }

    // Save as new (R276): the same content and id, nothing saved to compare with.
    detachBaseline(): void {
        this.baseline = null;
    }

    setName(name: string): void {
        this._name = name;
    }

    addStep(index: number, step: EditorStep): void {
        const clamped = Math.max(0, Math.min(index, this._steps.length));
        const steps = [...this._steps];
        steps.splice(clamped, 0, step);
        this._steps = steps;
    }

    updateStep(stepId: string, patch: EditorStepPatch): void {
        this._steps = this._steps.map(step => {
            return step.id === stepId ? { ...step, ...patch } : step;
        });
    }

    moveStep(from: number, to: number): void {
        const last = this._steps.length - 1;
        if (from === to || from < 0 || from > last || to < 0 || to > last) {
            return;
        }
        const steps = [...this._steps];
        const [moved] = steps.splice(from, 1);
        steps.splice(to, 0, moved);
        this._steps = steps;
    }

    removeStep(stepId: string): void {
        this._steps = this._steps.filter(step => step.id !== stepId);
    }

    toInput(): EditorWorkflowInput {
        return {
            id: this._id,
            name: this._name,
            models: [...this._models],
            steps: this._steps.map(EditorStepDraft.toInput)
        };
    }

    private static readonly SETTINGS_FIELD = "config.settings";

    private static readonly RULE_TARGET_FIELD = "config.assignment.rules.target";

    /*
     * The client-side checks that run before a save (R276, QBZ-12). A step error uses the server's
     * field vocabulary (R267), so the presenter marks client and server errors the same way. Stale
     * configuration (a team without members, a missing automation, a retired model, a deleted folder)
     * is a warning, not a blocker, and is not checked here; a rule target that is no longer valid is an
     * error (R299).
     */
    public static validate(params: ValidateWorkflowDraftParams): WorkflowDraftErrors {
        const stepErrors: StepValidationErrors[] = [];
        for (const step of params.steps) {
            const errors = WorkflowDraft.validateStep(step, params);
            if (errors.length > 0) {
                stepErrors.push({ stepId: step.id, errors });
            }
        }

        return {
            name: params.name.trim() === "" ? "Enter a workflow name." : null,
            steps: params.steps.length === 0 ? "Add at least one step." : null,
            stepErrors
        };
    }

    private static validateReviewStep(
        step: EditorStep,
        params: ValidateWorkflowDraftParams
    ): StepFieldError[] {
        if (!params.reviewAvailable) {
            return [];
        }

        const config = ReviewConfig.read(step.config);
        const errors: StepFieldError[] = [];
        if (config.teams.length === 0) {
            errors.push({
                field: "config.teams",
                message: "Choose at least one reviewing team.",
                ruleId: null
            });
        }

        const assignment = StepAssignment.read(config.assignment);
        const issues = RoutingRuleList.issues(assignment.rules, {
            stepTeamIds: config.teams,
            references: params.references
        });
        for (const issue of issues) {
            if (issue.kind === "error") {
                errors.push({
                    field: WorkflowDraft.RULE_TARGET_FIELD,
                    message: issue.message,
                    ruleId: issue.ruleId
                });
            }
        }

        return errors;
    }

    private static validateAutomationStep(
        step: EditorStep,
        automations: AutomationDefinition[]
    ): StepFieldError[] {
        const config = AutomationConfig.read(step.config);
        const definition = automations.find(item => item.id === config.automationId);
        if (!definition || definition.settingsSchema === null) {
            return [];
        }

        const errors: StepFieldError[] = [];
        const reported = new Set<string>();
        const missing = SettingsSchema.missingRequired(definition.settingsSchema, config.settings);
        for (const setting of missing) {
            reported.add(setting.key);
            errors.push({
                field: `${WorkflowDraft.SETTINGS_FIELD}.${setting.key}`,
                message: `${setting.label} is required.`,
                ruleId: null
            });
        }

        const validator = createJsonSchemaValidator(definition.settingsSchema);
        const result = validator.validate(config.settings);
        for (const issue of result.issues) {
            if (reported.has(issue.path)) {
                continue;
            }
            const field =
                issue.path === ""
                    ? WorkflowDraft.SETTINGS_FIELD
                    : `${WorkflowDraft.SETTINGS_FIELD}.${issue.path}`;
            errors.push({ field, message: issue.message, ruleId: null });
        }

        return errors;
    }

    private static validateAiStep(step: EditorStep): StepFieldError[] {
        const config = AiConfig.read(step.config);
        const errors: StepFieldError[] = [];
        if (config.instructions.trim() === "") {
            errors.push({
                field: "config.instructions",
                message: "Enter instructions for the AI.",
                ruleId: null
            });
        }
        if (config.model.trim() === "") {
            errors.push({ field: "config.model", message: "Choose an AI model.", ruleId: null });
        }
        return errors;
    }

    private static validateTypeConfig(
        step: EditorStep,
        params: ValidateWorkflowDraftParams
    ): StepFieldError[] {
        if (step.type === REVIEW_STEP_TYPE) {
            return WorkflowDraft.validateReviewStep(step, params);
        }
        if (step.type === AUTOMATION_STEP_TYPE) {
            return WorkflowDraft.validateAutomationStep(step, params.automations);
        }
        if (step.type === AI_STEP_TYPE && params.aiEditable) {
            return WorkflowDraft.validateAiStep(step);
        }
        return [];
    }

    /*
     * The server stores any colour string, so a colour that came from the API (e.g. `#fff`) is kept
     * as loaded; only a changed colour that is a hex attempt must be `#RRGGBB` (R273).
     */
    private static isChangedInvalidColour(step: EditorStep, baselineSteps: EditorStep[]): boolean {
        if (!step.color.startsWith("#") || StepColourRules.isHex(step.color)) {
            return false;
        }
        const loaded = baselineSteps.find(item => item.id === step.id);
        return !loaded || loaded.color !== step.color;
    }

    private static validateStep(
        step: EditorStep,
        params: ValidateWorkflowDraftParams
    ): StepFieldError[] {
        const errors: StepFieldError[] = [];
        if (step.title.trim() === "") {
            errors.push({ field: "title", message: "Enter a title for this step.", ruleId: null });
        }
        if (WorkflowDraft.isChangedInvalidColour(step, params.baselineSteps)) {
            errors.push({ field: "color", message: StepColourRules.HEX_MESSAGE, ruleId: null });
        }
        const typeErrors = WorkflowDraft.validateTypeConfig(step, params);

        return [...errors, ...typeErrors];
    }

    /*
     * Deep equality of JSON values that ignores the key order of objects. The draft compares a step's
     * untyped `config` with the stored one: a form may rebuild the same config with its keys in
     * another order, which must not count as a change.
     */
    public static isEqualJson(left: unknown, right: unknown): boolean {
        if (left === right) {
            return true;
        }
        if (Array.isArray(left) && Array.isArray(right)) {
            return WorkflowDraft.isEqualArrays(left, right);
        }
        if (WorkflowDraft.isRecord(left) && WorkflowDraft.isRecord(right)) {
            return WorkflowDraft.isEqualRecords(left, right);
        }
        return false;
    }

    private static isEqualArrays(left: unknown[], right: unknown[]): boolean {
        if (left.length !== right.length) {
            return false;
        }
        return left.every((item, index) => WorkflowDraft.isEqualJson(item, right[index]));
    }

    private static isEqualRecords(
        left: Record<string, unknown>,
        right: Record<string, unknown>
    ): boolean {
        const leftKeys = Object.keys(left);
        if (leftKeys.length !== Object.keys(right).length) {
            return false;
        }
        return leftKeys.every(key => {
            return (
                Object.prototype.hasOwnProperty.call(right, key) &&
                WorkflowDraft.isEqualJson(left[key], right[key])
            );
        });
    }

    private static isRecord(value: unknown): value is Record<string, unknown> {
        return typeof value === "object" && value !== null && !Array.isArray(value);
    }
}
