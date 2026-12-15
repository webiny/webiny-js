import { buildFieldsFromJsonSchema } from "@webiny/app-admin";
import type { FormModelFactory } from "@webiny/app-admin";
import type { JsonSchema } from "@webiny/app-admin";
import type { JsonSchemaFieldOptions } from "@webiny/app-admin";
import type { AutomationDefinition } from "~/admin/editor/domain/types.js";
import { AUTOMATION_FORM_MESSAGES } from "./automationFormMessages.js";
import { CommonStepForm } from "./CommonStepForm.js";
import { STEP_FORM_RENDERER } from "./stepFormRendererNames.js";
import { jsonSchemaValueToFormData } from "@webiny/app-admin";
import type { EditorStep } from "~/admin/editor/domain/types.js";
import { AutomationConfig } from "~/admin/editor/model/AutomationConfig.js";
import type { AutomationFormValues } from "./StepFormData.js";
import { formDataToJsonSchemaValue } from "@webiny/app-admin";
import type { EditorStepPatch } from "~/admin/editor/model/EditorStepPatch.js";
import { AutomationScope } from "~/shared/automation/AutomationScope.js";
import type { AutomationCardVm } from "~/admin/editor/presentation/stepDrawer/abstractions.js";
import { SettingsSchema } from "~/admin/editor/model/SettingsSchema.js";

export interface AutomationStepFormParams {
    definition: AutomationDefinition | null;
    readOnly?: boolean;
}

export interface AutomationCardsParams {
    definitions: AutomationDefinition[];
    namespace: string | null;
    selectedId: string | null;
}

export interface SwitchAutomationConfirmationVm {
    title: string;
    body: string;
    cancelLabel: string;
    confirmLabel: string;
}

export interface SwitchConfirmationParams {
    nextName: string;
    currentName: string;
}

export class AutomationStepForm {
    private static readonly SETTINGS_OPTIONS: JsonSchemaFieldOptions = {
        uiRenderers: { team: STEP_FORM_RENDERER.teams, user: STEP_FORM_RENDERER.userPicker }
    };

    public static build(params: AutomationStepFormParams): FormModelFactory.Config {
        const { definition } = params;
        const readOnly = params.readOnly ?? false;

        return {
            fields: registry => {
                const common = CommonStepForm.build({
                    registry,
                    descriptionPlaceholder: AUTOMATION_FORM_MESSAGES.descriptionPlaceholder,
                    readOnly
                });

                const automationId = registry
                    .text()
                    .label("Automation")
                    .renderer(STEP_FORM_RENDERER.automations)
                    .required(AUTOMATION_FORM_MESSAGES.automationRequired)
                    .afterChange(CommonStepForm.validateAfterChange("automationId"))
                    .disabled(readOnly);

                const fields: Record<string, FormModelFactory.FieldBuilder> = {
                    title: common.title,
                    color: common.color,
                    description: common.description,
                    automationId
                };

                if (definition !== null && definition.settingsSchema !== null) {
                    fields.settings = AutomationStepForm.buildSettingsField(
                        registry,
                        definition.name,
                        definition.settingsSchema,
                        readOnly
                    );
                }

                fields.notifications = common.notifications;

                return fields;
            }
        };
    }

    public static toFormData(
        step: EditorStep,
        definition: AutomationDefinition | null
    ): AutomationFormValues {
        const config = AutomationConfig.read(step.config);
        const common = CommonStepForm.toFormData(step);

        let automationId: string | null = null;
        if (config.automationId !== "") {
            automationId = config.automationId;
        }

        let settings: Record<string, unknown> | null = null;
        if (definition !== null && definition.settingsSchema !== null) {
            settings = jsonSchemaValueToFormData(definition.settingsSchema, config.settings);
        }

        return { ...common, automationId, settings };
    }

    public static toPatch(
        step: EditorStep,
        values: AutomationFormValues,
        definition: AutomationDefinition | null
    ): EditorStepPatch {
        const stored = AutomationConfig.read(step.config);
        const common = CommonStepForm.toPatch(step, values);

        let settings: unknown = {};
        if (values.automationId === stored.automationId) {
            settings = stored.settings;
        }
        if (definition !== null && definition.settingsSchema !== null && values.settings !== null) {
            settings = formDataToJsonSchemaValue(definition.settingsSchema, values.settings);
        }

        return { ...common, config: { automationId: values.automationId ?? "", settings } };
    }

    private static buildSettingsField(
        registry: FormModelFactory.FieldBuilderRegistry,
        automationName: string,
        schema: JsonSchema,
        readOnly: boolean
    ): FormModelFactory.FieldBuilder {
        return registry
            .object()
            .label("Settings")
            .renderer("objectAccordionSingle", {
                open: true,
                itemDescription: () => `Fields defined by ${automationName}.`
            })
            .fields(nested => {
                const builders = buildFieldsFromJsonSchema(
                    schema,
                    nested,
                    AutomationStepForm.SETTINGS_OPTIONS
                );
                for (const [key, builder] of Object.entries(builders)) {
                    builder.afterChange(CommonStepForm.validateAfterChange(`settings.${key}`));
                    builder.disabled(readOnly);
                }
                return builders;
            });
    }

    public static cards(params: AutomationCardsParams): AutomationCardVm[] {
        const { definitions, namespace, selectedId } = params;
        const cards: AutomationCardVm[] = [];

        for (const definition of definitions) {
            const covers =
                namespace !== null && AutomationScope.from(definition.models).covers([namespace]);
            if (!covers && definition.id !== selectedId) {
                continue;
            }
            cards.push({
                id: definition.id,
                name: definition.name,
                description: AutomationStepForm.schemaDescription(definition.settingsSchema)
            });
        }

        return cards;
    }

    public static emptyText(namespace: string | null): string {
        if (namespace !== null && namespace.startsWith("wb.")) {
            return AUTOMATION_FORM_MESSAGES.noAutomationsForPages;
        }
        return AUTOMATION_FORM_MESSAGES.noAutomationsForModel;
    }

    public static schemaDescription(schema: JsonSchema | null): string | null {
        const record: unknown = schema;
        if (!AutomationStepForm.isRecord(record)) {
            return null;
        }
        const description = record.description;
        if (typeof description === "string" && description !== "") {
            return description;
        }
        return null;
    }

    public static hasTeamSetting(schema: JsonSchema | null): boolean {
        return SettingsSchema.teamKeys(schema).length > 0;
    }

    public static hasUserSetting(schema: JsonSchema | null): boolean {
        return SettingsSchema.userKeys(schema).length > 0;
    }

    public static switchConfirmation(
        params: SwitchConfirmationParams
    ): SwitchAutomationConfirmationVm {
        return {
            title: `Switch to “${params.nextName}”?`,
            body: `The settings for ${params.currentName} are cleared. The change applies when you save the workflow.`,
            cancelLabel: AUTOMATION_FORM_MESSAGES.switchCancel,
            confirmLabel: AUTOMATION_FORM_MESSAGES.switchConfirm
        };
    }

    private static isRecord(value: unknown): value is Record<string, unknown> {
        return typeof value === "object" && value !== null && !Array.isArray(value);
    }
}
