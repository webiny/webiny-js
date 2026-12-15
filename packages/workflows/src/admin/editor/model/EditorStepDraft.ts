import { AI_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { AUTOMATION_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { REVIEW_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import type { EditorStep } from "~/admin/editor/domain/types.js";
import type { EditorStepInput } from "~/admin/editor/domain/types.js";
import { StepAssignment } from "./assignment/StepAssignment.js";
import { AiConfig } from "./AiConfig.js";
import { AutomationConfig } from "./AutomationConfig.js";
import { ReviewConfig } from "./ReviewConfig.js";
import type { AiTool } from "~/admin/editor/domain/types.js";
import type { StepContext } from "./StepContext.js";
import type { AutomationDefinition } from "~/admin/editor/domain/types.js";
import type { StepDetailRow } from "./StepDetailRow.js";
import { WorkflowDraft } from "./WorkflowDraft.js";
import { RoutingRuleList } from "./rules/RoutingRuleList.js";
import type { StepWarningLine } from "./StepWarningLine.js";
import { TEAMS_OFF_STEP_MESSAGE } from "./teamsOffMessage.js";
import { createJsonSchemaValidator } from "@webiny/app-admin/features/formModel/jsonSchema/createJsonSchemaValidator.js";
import { SettingsSchema } from "./SettingsSchema.js";
import type { StepFieldError } from "./StepFieldError.js";
import type { RoutingStrategy } from "~/shared/workflow/RoutingStrategy.js";
import { StepColourRules } from "~/admin/editor/domain/StepColourRules.js";
import type { NotificationTransport } from "~/admin/editor/domain/types.js";

export interface AutomationWarningsParams {
    definitions: AutomationDefinition[];
    selectedId: string | null;
    storedSettings: unknown;
    settingsPristine: boolean;
}

export interface AutomationWarnings {
    warning: string | null;
    settingsWarning: string | null;
}

export type StepErrorTab = "general" | "assignment";

export interface NewStepParams {
    id: string;
    type: string;
    transports: NotificationTransport[];
}

export class EditorStepDraft {
    private static readonly LICENCE_WARNING =
        "AI Power-Ups licence missing. This step fails when reached and can be restarted once the licence is back.";

    private static readonly GENERAL_FIELDS = new Set([
        "title",
        "color",
        "notifications",
        "config.teams",
        "config.automationId",
        "config.instructions",
        "config.model",
        "config.tools"
    ]);

    private static readonly ASSIGNMENT_FIELDS = new Set([
        "config.assignment.strategy",
        "config.assignment.allowManualPick"
    ]);

    private static readonly RULES_FIELD = "config.assignment.rules";

    private static readonly UNKNOWN_ITEM = "Unknown item";

    private static readonly STRATEGY_NAMES: Record<RoutingStrategy, string> = {
        none: "Team pool",
        roundRobin: "Round-robin",
        leastLoaded: "Least-loaded"
    };

    private static readonly EMAIL_TRANSPORT_ID = "e-mail";

    public static toInput(step: EditorStep): EditorStepInput {
        const notifications = step.notificationIds.map(id => ({ id }));
        const config = EditorStepDraft.toStepConfig(step);

        return {
            id: step.id,
            title: step.title,
            color: step.color,
            description: step.description,
            type: step.type,
            notifications,
            config
        };
    }

    public static summary(step: EditorStep, context: StepContext): string {
        if (step.type === REVIEW_STEP_TYPE) {
            return EditorStepDraft.getReviewSummary(step, context);
        }
        if (step.type === AUTOMATION_STEP_TYPE) {
            return EditorStepDraft.getAutomationSummary(step, context);
        }
        if (step.type === AI_STEP_TYPE) {
            return EditorStepDraft.getAiSummary(step, context);
        }
        return "";
    }

    public static details(step: EditorStep, context: StepContext): StepDetailRow[] {
        if (step.type === REVIEW_STEP_TYPE) {
            return EditorStepDraft.getReviewDetails(step, context);
        }
        if (step.type === AUTOMATION_STEP_TYPE) {
            return EditorStepDraft.getAutomationDetails(step, context);
        }
        if (step.type === AI_STEP_TYPE) {
            return EditorStepDraft.getAiDetails(step, context);
        }
        return [];
    }

    public static warnings(step: EditorStep, context: StepContext): StepWarningLine[] {
        if (step.type === REVIEW_STEP_TYPE) {
            return EditorStepDraft.getReviewWarnings(step, context);
        }
        if (step.type === AUTOMATION_STEP_TYPE) {
            const texts = EditorStepDraft.getAutomationStepWarnings(step, context);
            return EditorStepDraft.toWarningLines(texts);
        }
        if (step.type === AI_STEP_TYPE) {
            const texts = EditorStepDraft.getAiWarnings(step, context);
            return EditorStepDraft.toWarningLines(texts);
        }
        return [];
    }

    public static automationWarnings(params: AutomationWarningsParams): AutomationWarnings {
        const { definitions, selectedId, storedSettings, settingsPristine } = params;
        const warnings: AutomationWarnings = { warning: null, settingsWarning: null };

        if (selectedId === null) {
            return warnings;
        }

        const definition = definitions.find(item => item.id === selectedId);
        if (!definition) {
            warnings.warning = `The automation “${selectedId}” no longer exists.`;
            return warnings;
        }

        const schema = definition.settingsSchema;
        if (schema === null || !settingsPristine || !SettingsSchema.isNonEmpty(storedSettings)) {
            return warnings;
        }

        const result = createJsonSchemaValidator(schema).validate(storedSettings);
        if (!result.valid && result.issues.length > 0) {
            warnings.settingsWarning = `Saved settings no longer validate: ${result.issues[0].message}`;
        }

        return warnings;
    }

    public static errorTab(errors: StepFieldError[]): StepErrorTab | null {
        for (const error of errors) {
            const tab = EditorStepDraft.getTab(error.field);
            if (tab !== null) {
                return tab;
            }
        }
        return null;
    }

    private static teamNames(step: EditorStep, context: StepContext): string[] {
        const config = ReviewConfig.read(step.config);
        return config.teams.map(id => {
            const team = context.teams.find(item => item.id === id);
            return team ? team.name : EditorStepDraft.UNKNOWN_ITEM;
        });
    }

    private static assignmentSummary(step: EditorStep): string {
        const config = ReviewConfig.read(step.config);
        const assignment = StepAssignment.read(config.assignment);
        const parts: string[] = [];
        if (assignment.strategy !== null) {
            parts.push(EditorStepDraft.STRATEGY_NAMES[assignment.strategy]);
        }
        const count = assignment.rules.length;
        if (count > 0) {
            const noun = count === 1 ? "rule" : "rules";
            parts.push(`${count} routing ${noun}`);
        }
        if (assignment.allowManualPick) {
            parts.push("requester can pick");
        }
        return parts.join(" · ");
    }

    public static create(params: NewStepParams): EditorStep {
        const hasEmail = params.transports.some(
            transport => transport.id === EditorStepDraft.EMAIL_TRANSPORT_ID
        );
        const ticked = params.type === REVIEW_STEP_TYPE && hasEmail;

        return {
            id: params.id,
            title: "",
            color: StepColourRules.DEFAULT,
            description: null,
            type: params.type,
            notificationIds: ticked ? [EditorStepDraft.EMAIL_TRANSPORT_ID] : [],
            config: EditorStepDraft.createConfig(params.type)
        };
    }

    private static toStepConfig(step: EditorStep): unknown {
        if (step.type === REVIEW_STEP_TYPE) {
            const config = ReviewConfig.read(step.config);
            const assignment = config.assignment ?? StepAssignment.initial();
            return { teams: config.teams, assignment };
        }
        if (step.type === AUTOMATION_STEP_TYPE) {
            const config = AutomationConfig.read(step.config);
            return { automationId: config.automationId, settings: config.settings };
        }
        if (step.type === AI_STEP_TYPE) {
            const config = AiConfig.read(step.config);
            return { instructions: config.instructions, model: config.model, tools: config.tools };
        }
        return step.config;
    }

    private static getReviewSummary(step: EditorStep, context: StepContext): string {
        if (!context.reviewAvailable) {
            return "";
        }
        const config = ReviewConfig.read(step.config);
        if (config.teams.length === 0) {
            return "";
        }

        const parts = [EditorStepDraft.teamNames(step, context).join(" + ")];
        const assignment = EditorStepDraft.assignmentSummary(step);
        if (assignment !== "") {
            parts.push(assignment);
        }

        return parts.join(" · ");
    }

    private static getAutomationSummary(step: EditorStep, context: StepContext): string {
        const config = AutomationConfig.read(step.config);
        const definition = context.automations.find(item => item.id === config.automationId);
        return definition ? definition.name : config.automationId;
    }

    private static anyToolChangesContent(chosen: string[], listed: AiTool[] | null): boolean {
        if (listed === null) {
            return false;
        }
        return chosen.some(name => {
            return listed.some(tool => tool.name === name && tool.changesContent);
        });
    }

    private static getAiSummary(step: EditorStep, context: StepContext): string {
        const config = AiConfig.read(step.config);
        const count = config.tools.length;
        const tools = `${count} ${count === 1 ? "tool" : "tools"}`;
        const changes = EditorStepDraft.anyToolChangesContent(config.tools, context.aiTools);
        const suffix = changes ? " · can change content" : "";
        if (config.model === "") {
            return `No model chosen · ${tools}${suffix}`;
        }
        const models = context.aiModels;
        const model = models === null ? undefined : models.find(item => item.id === config.model);
        const name = model ? model.name : config.model;
        const retired = models !== null && models.length > 0 && model === undefined;
        if (retired) {
            return `${name} (no longer offered) · ${tools}${suffix}`;
        }
        return `${name} · ${tools}${suffix}`;
    }

    private static getReviewDetails(step: EditorStep, context: StepContext): StepDetailRow[] {
        if (!context.reviewAvailable) {
            return [];
        }
        const config = ReviewConfig.read(step.config);
        if (config.teams.length === 0) {
            return [];
        }
        const rows: StepDetailRow[] = [
            { label: "Reviewing teams", value: EditorStepDraft.teamNames(step, context).join(", ") }
        ];
        const assignment = EditorStepDraft.assignmentSummary(step);
        if (assignment !== "") {
            rows.push({ label: "Assignment", value: assignment });
        }
        return rows;
    }

    private static toDisplayValue(value: unknown): string {
        if (typeof value === "string") {
            return value;
        }
        if (typeof value === "number" || typeof value === "boolean") {
            return String(value);
        }
        return "";
    }

    private static getKeySettingRow(
        definition: AutomationDefinition | undefined,
        settings: Record<string, unknown>
    ): StepDetailRow | null {
        if (definition === undefined || definition.keySetting === null) {
            return null;
        }
        const key = definition.keySetting;
        const stored = settings[key];
        let value = EditorStepDraft.toDisplayValue(stored);
        if (Array.isArray(stored)) {
            value = stored
                .map(EditorStepDraft.toDisplayValue)
                .filter(item => item !== "")
                .join(", ");
        }
        if (value === "") {
            return null;
        }
        const title = definition.settingsSchema?.properties?.[key]?.title;
        return { label: typeof title === "string" && title !== "" ? title : key, value };
    }

    private static getAutomationDetails(step: EditorStep, context: StepContext): StepDetailRow[] {
        const config = AutomationConfig.read(step.config);
        const definition = context.automations.find(item => item.id === config.automationId);
        const rows: StepDetailRow[] = [
            { label: "Automation", value: definition ? definition.name : config.automationId }
        ];
        const keyRow = EditorStepDraft.getKeySettingRow(definition, config.settings);
        if (keyRow !== null) {
            rows.push(keyRow);
        }
        return rows;
    }

    private static getAiDetails(step: EditorStep, context: StepContext): StepDetailRow[] {
        const config = AiConfig.read(step.config);
        const rows: StepDetailRow[] = [];
        if (config.model !== "") {
            const models = context.aiModels;
            const model =
                models === null ? undefined : models.find(item => item.id === config.model);
            rows.push({ label: "Model", value: model ? model.name : config.model });
        }
        if (config.tools.length > 0) {
            const listed = context.aiTools;
            const names = config.tools.map(name => {
                const tool = listed === null ? undefined : listed.find(item => item.name === name);
                if (tool === undefined) {
                    return name;
                }
                return tool.changesContent ? `${tool.label} (changes content)` : tool.label;
            });
            rows.push({ label: "Tools", value: names.join(", ") });
        }
        return rows;
    }

    private static toWarningLines(texts: string[]): StepWarningLine[] {
        return texts.map((text): StepWarningLine => {
            return { text, severity: "warning" };
        });
    }

    private static getReviewWarnings(step: EditorStep, context: StepContext): StepWarningLine[] {
        if (!context.reviewAvailable) {
            return [{ text: TEAMS_OFF_STEP_MESSAGE, severity: "warning" }];
        }

        const config = ReviewConfig.read(step.config);

        const assignment = StepAssignment.read(config.assignment);
        const issues = RoutingRuleList.issues(assignment.rules, {
            stepTeamIds: config.teams,
            references: context.references
        });
        const orderedIssues = [...issues].sort((a, b) => {
            if (a.index !== b.index) {
                return a.index - b.index;
            }
            return Number(a.kind === "warning") - Number(b.kind === "warning");
        });
        const lines: StepWarningLine[] = [];
        for (const issue of orderedIssues) {
            const text = `Rule ${issue.index + 1}: ${issue.message}`;
            lines.push({ text, severity: issue.kind, ruleId: issue.ruleId });
        }

        for (const id of config.teams) {
            const team = context.teams.find(item => item.id === id);
            if (team && team.memberCount === 0) {
                lines.push({ text: `${team.name} has no members.`, severity: "warning" });
            }
        }

        return lines;
    }

    private static getAutomationStepWarnings(step: EditorStep, context: StepContext): string[] {
        if (!context.automationsLoaded) {
            return [];
        }
        const current = AutomationConfig.read(step.config);
        let baseline: ReturnType<typeof AutomationConfig.read> | null = null;
        if (context.baselineStep !== null) {
            baseline = AutomationConfig.read(context.baselineStep.config);
        }
        const pristine =
            baseline !== null &&
            baseline.automationId === current.automationId &&
            WorkflowDraft.isEqualJson(baseline.settings, current.settings);
        const warnings = EditorStepDraft.automationWarnings({
            definitions: context.automations,
            selectedId: current.automationId === "" ? null : current.automationId,
            storedSettings: baseline === null ? undefined : baseline.settings,
            settingsPristine: pristine
        });
        return [warnings.warning, warnings.settingsWarning].filter(
            (warning): warning is string => warning !== null
        );
    }

    private static getAiWarnings(step: EditorStep, context: StepContext): string[] {
        if (!context.aiEditable) {
            return [EditorStepDraft.LICENCE_WARNING];
        }
        const config = AiConfig.read(step.config);
        const models = context.aiModels;
        if (config.model === "" || models === null || models.length === 0) {
            return [];
        }
        if (models.some(item => item.id === config.model)) {
            return [];
        }
        return [
            `The AI model “${config.model}” is no longer offered. Choose another model; until then this step fails when reached.`
        ];
    }

    private static getTab(field: string): StepErrorTab | null {
        if (
            EditorStepDraft.ASSIGNMENT_FIELDS.has(field) ||
            field === EditorStepDraft.RULES_FIELD ||
            field.startsWith(`${EditorStepDraft.RULES_FIELD}.`)
        ) {
            return "assignment";
        }
        if (EditorStepDraft.GENERAL_FIELDS.has(field)) {
            return "general";
        }
        if (field.startsWith("config.teams.") || field.startsWith("config.settings.")) {
            return "general";
        }
        return null;
    }

    private static createConfig(type: string): unknown {
        if (type === REVIEW_STEP_TYPE) {
            return { teams: [], assignment: StepAssignment.initial() };
        }
        if (type === AUTOMATION_STEP_TYPE) {
            return { automationId: "", settings: {} };
        }
        if (type === AI_STEP_TYPE) {
            return { instructions: "", model: "", tools: [] };
        }
        return {};
    }
}
