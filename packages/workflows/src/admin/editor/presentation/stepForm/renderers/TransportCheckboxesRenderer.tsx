import React from "react";
import { Alert } from "@webiny/admin-ui";
import { CheckboxGroup } from "@webiny/admin-ui";
import { FormComponentDescription } from "@webiny/admin-ui";
import { FormComponentLabel } from "@webiny/admin-ui";
import { Separator } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { cn } from "@webiny/admin-ui";
import { createFieldRenderer } from "@webiny/app-admin/features/formModel/createFieldRenderer.js";
import { STEP_FORM_MESSAGES } from "../stepFormMessages.js";
import { useFeature } from "@webiny/app";
import { EditorOptionsPresenterFeature } from "~/admin/editor/presentation/editorOptions/feature.js";
import { StepDrawerPresenterFeature } from "~/admin/editor/presentation/stepDrawer/feature.js";
import { WRAPPING_LABEL_CLASS_NAME } from "./wrappingLabelClassName.js";
import "../stepFormRendererNames.js";

// Notify via always follows another field of the General tab, so it opens with the section divider.
const SECTION_CLASS_NAME = "w-full flex flex-col gap-md";

/*
 * Notify via (R272, D129, D151): one checkbox per listed transport. Ids on the step that are not
 * listed are kept on every change and never shown.
 */
export const TransportCheckboxesRenderer = createFieldRenderer<"workflowTransports">(
    ({ field }) => {
        const { presenter: editorOptions } = useFeature(EditorOptionsPresenterFeature);
        const { presenter: drawer } = useFeature(StepDrawerPresenterFeature);
        const transports = editorOptions.vm.transports;
        const stored: string[] = Array.isArray(field.value) ? field.value : [];
        const knownIds = transports.items.map(option => option.id);
        const known = new Set(knownIds);
        const kept = stored.filter(id => !known.has(id));
        const ticked = stored.filter(id => known.has(id));

        const heading = (
            <>
                <FormComponentLabel text={field.label} disabled={field.disabled} />
                <FormComponentDescription text={field.description} disabled={field.disabled} />
            </>
        );

        if (transports.status === "failed") {
            return (
                <div className={SECTION_CLASS_NAME}>
                    <Separator />
                    {heading}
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

        if (transports.status === "loading") {
            return (
                <div className={SECTION_CLASS_NAME}>
                    <Separator />
                    {heading}
                </div>
            );
        }

        if (transports.items.length === 0) {
            return (
                <div className={SECTION_CLASS_NAME}>
                    <Separator />
                    {heading}
                    <Text size={"sm"}>{STEP_FORM_MESSAGES.noTransports}</Text>
                </div>
            );
        }

        const items = transports.items.map(option => {
            const label = (
                <span className={cn("flex flex-col gap-xs", WRAPPING_LABEL_CLASS_NAME)}>
                    <span className={cn(WRAPPING_LABEL_CLASS_NAME, "break-words")}>
                        {option.title}
                    </span>
                    {option.description && (
                        <Text size={"sm"} className={cn(WRAPPING_LABEL_CLASS_NAME, "break-words")}>
                            {option.description}
                        </Text>
                    )}
                </span>
            );
            return { label, value: option.id };
        });

        return (
            <div className={SECTION_CLASS_NAME}>
                <Separator />
                <CheckboxGroup
                    label={field.label}
                    note={field.description}
                    disabled={field.disabled}
                    validation={field.validation}
                    items={items}
                    value={ticked}
                    onChange={values => {
                        field.onChange([...kept, ...values]);
                        field.onBlur();
                    }}
                />
            </div>
        );
    }
);
