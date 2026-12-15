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
    // The chosen definition; null for a step with no (or an unlisted) automation: no settings field.
    definition: AutomationDefinition | null;
    // Every field is disabled while a save is in flight (the editor ignores edits then).
    readOnly?: boolean;
}

export interface AutomationCardsParams {
    definitions: AutomationDefinition[];
    // The workflow's model, e.g. `cms.article` or `wb.page`; null when no model is open (R284): nothing covers it.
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
    // The `team` hint of a setting renders as the teams picker and the `user` hint as the user picker (R271, R285).
    private static readonly SETTINGS_OPTIONS: JsonSchemaFieldOptions = {
        uiRenderers: { team: STEP_FORM_RENDERER.teams, user: STEP_FORM_RENDERER.userPicker }
    };

    /*
     * The Automation step form (R270, R274): the common fields, the automation cards, the settings
     * generated from the definition's JSON schema, and Notify via. One body, no tabs.
     */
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
                    // The server refuses a step with no automation (`config.automationId`).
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

    /*
     * The Automation step as form values: the common fields, the stored automation id (null for none)
     * and the settings converted to form data by the adapter (R271). A definition with no schema has
     * no settings form.
     */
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

    /*
     * What Done writes for an Automation step: the common fields and the config
     * `{ automationId, settings }` (R270, Review Focus 3). Settings go back through the adapter; a
     * definition with no schema keeps the stored settings of the same automation.
     */
    public static toPatch(
        step: EditorStep,
        values: AutomationFormValues,
        definition: AutomationDefinition | null
    ): EditorStepPatch {
        const stored = AutomationConfig.read(step.config);
        const common = CommonStepForm.toPatch(step, values);

        // The stored settings belong to the stored automation only; a switched step starts empty (QBZ-14).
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

    /*
     * The cards of the automation field (D35, R274): the definitions covering the workflow's model,
     * plus the stored one even when it does not cover it, so the field never points at a hidden card.
     */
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

    // The reason shown when no automation covers the model (R269, QBZ-44): pages in the Website Builder.
    public static emptyText(namespace: string | null): string {
        if (namespace !== null && namespace.startsWith("wb.")) {
            return AUTOMATION_FORM_MESSAGES.noAutomationsForPages;
        }
        return AUTOMATION_FORM_MESSAGES.noAutomationsForModel;
    }

    // The settings schema's top-level `description` (definitions have no description field, R274), or null.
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

    /*
     * True when a top-level setting of the schema carries the `team` ui hint: the drawer then asks
     * for the first team results, so the setting's picker has options (R284). The key list is Task 9's
     * `getTeamSettingKeys`, which also feeds the editor's team-name lookup.
     */
    public static hasTeamSetting(schema: JsonSchema | null): boolean {
        return SettingsSchema.teamKeys(schema).length > 0;
    }

    /*
     * True when a top-level setting of the schema carries the `user` ui hint: the drawer then asks for
     * the first user results, so the setting's picker has options (R285). The key list is
     * `getUserSettingKeys` (Task 14), which also tells which saved ids to resolve.
     */
    public static hasUserSetting(schema: JsonSchema | null): boolean {
        return SettingsSchema.userKeys(schema).length > 0;
    }

    // The texts of "Switch to “{automation}”?" (QBZ-14); the signing-secret clause is dropped (D67).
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
