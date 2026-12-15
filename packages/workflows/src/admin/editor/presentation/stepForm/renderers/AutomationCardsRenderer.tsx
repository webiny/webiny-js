import React from "react";
import { useRef } from "react";
import { Alert } from "@webiny/admin-ui";
import { FormComponentErrorMessage } from "@webiny/admin-ui";
import { FormComponentLabel } from "@webiny/admin-ui";
import { RadioGroup } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { cn } from "@webiny/admin-ui";
import { createFieldRenderer } from "@webiny/app-admin/features/formModel/createFieldRenderer.js";
import { STEP_FORM_MESSAGES } from "../stepFormMessages.js";
import { useFeature } from "@webiny/app";
import { EditorOptionsPresenterFeature } from "~/admin/editor/presentation/editorOptions/feature.js";
import { StepDrawerPresenterFeature } from "~/admin/editor/presentation/stepDrawer/feature.js";
import { WRAPPING_LABEL_CLASS_NAME } from "./wrappingLabelClassName.js";
import "../stepFormRendererNames.js";

const ARROW_KEYS = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];

/*
 * The automation as radio cards (R274, D14): name and description per definition. A click, Space or
 * Enter asks the options to select, the drawer presenter decides between switching at once and
 * confirming (QBZ-14). The arrow keys only move the focus (manual activation): the stock radio
 * checks the card it focuses, which here would ask to switch on every arrow press.
 */
export const AutomationCardsRenderer = createFieldRenderer<"workflowAutomationCards">(
    ({ field }) => {
        const { presenter: editorOptions } = useFeature(EditorOptionsPresenterFeature);
        const { presenter: drawer } = useFeature(StepDrawerPresenterFeature);
        const list = editorOptions.vm.automations;
        const automations = drawer.vm.automations;
        const arrowKeyRef = useRef(false);
        const invalid = field.validation.isValid === false;
        const value = typeof field.value === "string" ? field.value : undefined;

        const labelId = `${field.name}-label`;
        const label = (
            <FormComponentLabel
                id={labelId}
                text={field.label}
                required
                disabled={field.disabled}
                invalid={invalid}
            />
        );

        if (list.status === "failed") {
            return (
                <div className={"w-full"}>
                    {label}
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

        if (list.status === "loading") {
            return <div className={"w-full"}>{label}</div>;
        }

        const handleKeyDownCapture = (event: React.KeyboardEvent<HTMLDivElement>) => {
            if (ARROW_KEYS.includes(event.key)) {
                arrowKeyRef.current = true;
            }
        };

        const handleKeyUpCapture = (event: React.KeyboardEvent<HTMLDivElement>) => {
            if (ARROW_KEYS.includes(event.key)) {
                arrowKeyRef.current = false;
            }
        };

        // The stock radio ignores Enter; on a focused card it selects that card, like Space.
        const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
            const target = event.target;
            if (event.key !== "Enter" || field.disabled || !(target instanceof HTMLButtonElement)) {
                return;
            }
            if (target.getAttribute("role") === "radio") {
                event.preventDefault();
                drawer.selectAutomation(target.value);
            }
        };

        const handleChange = (id: string) => {
            if (arrowKeyRef.current) {
                return;
            }
            drawer.selectAutomation(id);
        };

        return (
            <div className={"flex w-full flex-col gap-sm"}>
                {label}
                {automations.cards.length === 0 && <Text size={"sm"}>{automations.emptyText}</Text>}
                {automations.cards.length > 0 && (
                    <div
                        onKeyDownCapture={handleKeyDownCapture}
                        onKeyUpCapture={handleKeyUpCapture}
                        onKeyDown={handleKeyDown}
                    >
                        <RadioGroup
                            aria-labelledby={labelId}
                            value={value ?? ""}
                            disabled={field.disabled}
                            items={automations.cards.map(option => ({
                                id: `${field.name}-${option.id}`,
                                value: option.id,
                                label: (
                                    <span
                                        className={cn("flex flex-col", WRAPPING_LABEL_CLASS_NAME)}
                                    >
                                        <Text className={"break-words"}>{option.name}</Text>
                                        {option.description && (
                                            <Text size={"sm"} className={"break-words"}>
                                                {option.description}
                                            </Text>
                                        )}
                                    </span>
                                )
                            }))}
                            onChange={handleChange}
                        />
                    </div>
                )}
                <FormComponentErrorMessage
                    text={field.validation.message}
                    invalid={invalid}
                    disabled={field.disabled}
                />
                {automations.warning && (
                    <Alert type={"warning"} variant={"subtle"}>
                        {automations.warning}
                    </Alert>
                )}
                {automations.settingsWarning && (
                    <Alert type={"warning"} variant={"subtle"}>
                        {automations.settingsWarning}
                    </Alert>
                )}
            </div>
        );
    }
);
