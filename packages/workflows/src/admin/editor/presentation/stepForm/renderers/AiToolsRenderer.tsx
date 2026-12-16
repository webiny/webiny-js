import React from "react";
import { Alert } from "@webiny/admin-ui";
import { CheckboxGroup } from "@webiny/admin-ui";
import { FormComponentDescription } from "@webiny/admin-ui";
import { FormComponentErrorMessage } from "@webiny/admin-ui";
import { FormComponentLabel } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { cn } from "@webiny/admin-ui";
import { createFieldRenderer } from "@webiny/app-admin/features/formModel/createFieldRenderer.js";
import { ReactComponent as EditNoteIcon } from "@webiny/icons/edit_note.svg";
import { AI_FORM_MESSAGES } from "../aiFormMessages.js";
import { STEP_FORM_MESSAGES } from "../stepFormMessages.js";
import { useFeature } from "@webiny/app";
import { EditorOptionsPresenterFeature } from "~/admin/editor/presentation/editorOptions/feature.js";
import { StepDrawerPresenterFeature } from "~/admin/editor/presentation/stepDrawer/feature.js";
import { WRAPPING_LABEL_CLASS_NAME } from "./wrappingLabelClassName.js";
import "../stepFormRendererNames.js";

export const AiToolsRenderer = createFieldRenderer<"workflowAiTools">(({ field }) => {
    const { presenter: editorOptions } = useFeature(EditorOptionsPresenterFeature);
    const { presenter: drawer } = useFeature(StepDrawerPresenterFeature);
    const aiTools = editorOptions.vm.aiTools;
    const stored: string[] = Array.isArray(field.value) ? field.value : [];
    const known = new Set(aiTools.items.map(option => option.name));
    const kept = stored.filter(name => !known.has(name));
    const ticked = stored.filter(name => known.has(name));

    if (aiTools.status === "failed") {
        return (
            <div className={"w-full"}>
                <FormComponentLabel text={field.label} disabled={field.disabled} />
                <Alert
                    type={"danger"}
                    variant={"subtle"}
                    actions={
                        <Alert.Action
                            text={STEP_FORM_MESSAGES.tryAgain}
                            onClick={() => {
                                void drawer.retryOptions();
                            }}
                        />
                    }
                >
                    {STEP_FORM_MESSAGES.optionsFailed}
                </Alert>
            </div>
        );
    }

    if (aiTools.status === "loading") {
        return (
            <div className={"w-full"}>
                <FormComponentLabel text={field.label} disabled={field.disabled} />
            </div>
        );
    }

    const invalid = field.validation.isValid === false;

    if (aiTools.items.length === 0) {
        if (!invalid) {
            return null;
        }
        return (
            <div className={"flex w-full flex-col gap-sm"}>
                <FormComponentLabel text={field.label} disabled={field.disabled} invalid />
                <FormComponentErrorMessage
                    text={field.validation.message}
                    invalid
                    disabled={field.disabled}
                />
            </div>
        );
    }

    const labelId = `${field.name}-label`;
    const hintId = `${field.name}-hint`;

    const onChange = (values: string[]) => {
        field.onChange([...kept, ...values]);
        field.onBlur();
    };

    return (
        <div
            className={"flex w-full flex-col gap-sm"}
            role={"group"}
            aria-labelledby={labelId}
            aria-describedby={hintId}
        >
            <FormComponentLabel
                id={labelId}
                text={field.label}
                disabled={field.disabled}
                invalid={invalid}
            />
            <CheckboxGroup
                disabled={field.disabled}
                value={ticked}
                onChange={onChange}
                items={aiTools.items.map(option => ({
                    id: `ai-tool-${option.name}`,
                    value: option.name,
                    label: (
                        <span className={cn("flex flex-col gap-xs", WRAPPING_LABEL_CLASS_NAME)}>
                            <span
                                className={cn(
                                    "flex items-center gap-sm",
                                    WRAPPING_LABEL_CLASS_NAME
                                )}
                            >
                                <span>{option.label}</span>
                                {option.changesContent && (
                                    <Tag
                                        variant={"warning"}
                                        content={AI_FORM_MESSAGES.changesContentTag}
                                        icon={<EditNoteIcon />}
                                    />
                                )}
                            </span>
                            <Text size={"sm"} className={WRAPPING_LABEL_CLASS_NAME}>
                                {option.summary}
                            </Text>
                        </span>
                    )
                }))}
            />
            <FormComponentErrorMessage
                text={field.validation.message}
                invalid={invalid}
                disabled={field.disabled}
            />
            <FormComponentDescription
                id={hintId}
                text={AI_FORM_MESSAGES.toolsHint}
                disabled={field.disabled}
            />
        </div>
    );
});
