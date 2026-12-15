import { z } from "zod";
import type { FormModelFactory } from "@webiny/app-admin";
import { StepColourRules } from "../../domain/StepColourRules.js";
import { STEP_FORM_MESSAGES } from "./stepFormMessages.js";
import { STEP_FORM_RENDERER } from "./stepFormRendererNames.js";
import type { EditorStep } from "~/admin/editor/domain/types.js";
import type { CommonFormValues } from "./StepFormData.js";
import type { EditorStepPatch } from "~/admin/editor/model/EditorStepPatch.js";
import type { AfterChangeCallback } from "@webiny/app-admin";

export interface CommonFieldsParams {
    registry: FormModelFactory.FieldBuilderRegistry;
    descriptionPlaceholder: string;
    // The AI step without the licence (R275): every field is disabled.
    readOnly: boolean;
}

export interface CommonFieldBuilders {
    title: FormModelFactory.FieldBuilder;
    color: FormModelFactory.FieldBuilder;
    description: FormModelFactory.FieldBuilder;
    notifications: FormModelFactory.FieldBuilder;
}

export class CommonStepForm {
    private static readonly colourSchema = z
        .string()
        .refine(StepColourRules.isValid, { message: STEP_FORM_MESSAGES.hexColour });

    // Title, Colour, Description and Notify via: the fields every step has (R270). The type's builder places them.
    public static build(params: CommonFieldsParams): CommonFieldBuilders {
        const { registry, descriptionPlaceholder, readOnly } = params;

        const title = registry
            .text()
            .label("Title")
            .placeholder("e.g. Legal sign-off")
            .required(STEP_FORM_MESSAGES.titleRequired)
            .afterChange(CommonStepForm.validateAfterChange("title"))
            .disabled(readOnly);

        const color = registry
            .text()
            .label("Colour")
            .renderer(STEP_FORM_RENDERER.colour)
            .schema(CommonStepForm.colourSchema)
            .afterChange(CommonStepForm.validateAfterChange("color"))
            .disabled(readOnly);

        const description = registry
            .text()
            .label("Description")
            .placeholder(descriptionPlaceholder)
            .renderer("textarea", { rows: 3 })
            .disabled(readOnly);

        const notifications = registry
            .text()
            .list()
            .label("Notify via")
            .description(STEP_FORM_MESSAGES.notifyHint)
            .renderer(STEP_FORM_RENDERER.transports)
            .disabled(readOnly);

        return { title, color, description, notifications };
    }

    // The common fields of a step as form values; the notification ids keep every stored id, listed or not (D151).
    public static toFormData(step: EditorStep): CommonFormValues {
        return {
            title: step.title,
            color: step.color,
            description: step.description ?? "",
            notifications: [...step.notificationIds]
        };
    }

    /*
     * The common part of what Done writes (R270): an unfinished hex or a cleared colour stays in the
     * field and never reaches the draft, so the step keeps its colour (R273).
     */
    public static toPatch(step: EditorStep, values: CommonFormValues): EditorStepPatch {
        let color = step.color;
        if (values.color && StepColourRules.isValid(values.color)) {
            color = values.color;
        }

        let description: string | null = null;
        if (values.description) {
            description = values.description;
        }

        return {
            title: values.title ?? "",
            color,
            description,
            notificationIds: values.notifications ?? []
        };
    }

    /*
     * FormModel validates on blur only after a submit, so a field with a client rule validates after
     * each edit instead: its message appears once it was edited (QBZ-13) and the next edit replaces a
     * server error set with `setValidation`.
     */
    public static validateAfterChange(path: string): AfterChangeCallback {
        return (_value, params) => {
            // A rejected validation is not actionable here: the field keeps its previous state.
            params.form
                .field(path)
                .validate()
                .catch(() => undefined);
        };
    }
}
