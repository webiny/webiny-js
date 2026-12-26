import type { FormModelFactory } from "@webiny/app-admin";
import { AI_FORM_MESSAGES } from "./aiFormMessages.js";
import { CommonStepForm } from "./CommonStepForm.js";
import { STEP_FORM_RENDERER } from "./stepFormRendererNames.js";
import type { EditorStep } from "~/admin/editor/domain/types.js";
import { AiConfig } from "~/admin/editor/model/AiConfig.js";
import type { AiFormValues } from "./StepFormData.js";
import type { EditorStepPatch } from "~/admin/editor/model/EditorStepPatch.js";
import type { PickerOption } from "~/admin/components/picker/PickerOption.js";
import type { AiModel } from "~/admin/editor/domain/types.js";

export interface AiStepFormParams {
    readOnly: boolean;
}

export interface AiModelOptionsParams {
    models: AiModel[];
    loaded: boolean;
    query: string;
    selectedId: string | null;
}

export interface AiModelOptions {
    options: PickerOption[];
    selected: PickerOption | null;
    empty: boolean;
}

export class AiStepForm {
    public static build(params: AiStepFormParams): FormModelFactory.Config {
        const { readOnly } = params;

        return {
            fields: registry => {
                const common = CommonStepForm.build({
                    registry,
                    descriptionPlaceholder: AI_FORM_MESSAGES.descriptionPlaceholder,
                    readOnly
                });

                const instructions = registry
                    .text()
                    .label("Instructions")
                    .placeholder(AI_FORM_MESSAGES.instructionsPlaceholder)
                    .note(AI_FORM_MESSAGES.instructionsHint)
                    .renderer("textarea", { rows: 6 })
                    .required(AI_FORM_MESSAGES.instructionsRequired)
                    .afterChange(CommonStepForm.validateAfterChange("instructions"))
                    .disabled(readOnly);

                const model = registry
                    .text()
                    .label("Model")
                    .note(AI_FORM_MESSAGES.modelHint)
                    .renderer(STEP_FORM_RENDERER.aiModel)
                    .required(AI_FORM_MESSAGES.modelRequired)
                    .afterChange(CommonStepForm.validateAfterChange("model"))
                    .disabled(readOnly);

                const tools = registry
                    .text()
                    .list()
                    .label("Tools")
                    .renderer(STEP_FORM_RENDERER.aiTools)
                    .disabled(readOnly);

                return {
                    title: common.title,
                    color: common.color,
                    description: common.description,
                    instructions,
                    model,
                    tools,
                    notifications: common.notifications
                };
            }
        };
    }

    public static toFormData(step: EditorStep): AiFormValues {
        const config = AiConfig.read(step.config);
        const common = CommonStepForm.toFormData(step);

        let model: string | null = null;
        if (config.model !== "") {
            model = config.model;
        }

        return { ...common, instructions: config.instructions, model, tools: config.tools };
    }

    public static toPatch(step: EditorStep, values: AiFormValues): EditorStepPatch {
        const common = CommonStepForm.toPatch(step, values);

        return {
            ...common,
            config: {
                instructions: values.instructions ?? "",
                model: values.model ?? "",
                tools: values.tools ?? []
            }
        };
    }

    public static modelOptions(params: AiModelOptionsParams): AiModelOptions {
        const { models, loaded, query, selectedId } = params;
        const needle = query.trim().toLowerCase();
        const options = models
            .filter(model => AiStepForm.matches(model, needle))
            .map(AiStepForm.toOption);

        let selected: PickerOption | null = null;
        if (selectedId !== null) {
            const known = models.find(model => model.id === selectedId);
            if (known) {
                selected = AiStepForm.toOption(known);
            } else if (loaded) {
                selected = {
                    id: selectedId,
                    label: `${selectedId} (no longer offered)`,
                    description: null,
                    warning: `The AI model “${selectedId}” is no longer offered. Choose another model; until then this step fails when reached.`,
                    muted: false,
                    disabled: false,
                    icon: null,
                    note: null
                };
            } else {
                selected = {
                    id: selectedId,
                    label: selectedId,
                    description: null,
                    warning: null,
                    muted: false,
                    disabled: false,
                    icon: null,
                    note: null
                };
            }
        }

        return { options, selected, empty: loaded && models.length === 0 };
    }

    private static toDescription(model: AiModel): string {
        if (model.description) {
            return `${model.providerName} · ${model.description}`;
        }
        return model.providerName;
    }

    private static toOption(model: AiModel): PickerOption {
        return {
            id: model.id,
            label: model.name,
            description: AiStepForm.toDescription(model),
            warning: null,
            muted: false,
            disabled: false,
            icon: null,
            note: null
        };
    }

    private static matches(model: AiModel, needle: string): boolean {
        return (
            model.name.toLowerCase().includes(needle) ||
            model.providerName.toLowerCase().includes(needle)
        );
    }
}
