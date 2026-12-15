import React from "react";
import { useState } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { useFeature } from "@webiny/app";
import { Button } from "@webiny/admin-ui";
import { FormComponentNote } from "@webiny/admin-ui";
import type { PickerSize } from "~/admin/components/picker/PickerSize.js";
import { WorkflowPicker } from "~/admin/components/picker/WorkflowPicker.js";
import { PickerOptions } from "~/admin/components/picker/PickerOptions.js";
import { ReferenceOptionsPresenterFeature } from "~/admin/editor/presentation/referenceOptions/feature.js";
import { ASSIGNMENT_FORM_MESSAGES } from "../assignmentFormMessages.js";
import { StepFormPickerOption } from "../StepFormPickerOption.js";
import { PickerLoadFailed } from "./PickerLoadFailed.js";

export interface FolderPickerControlProps {
    label: string;
    description?: string;
    placeholder: string;
    anyLabel: string | null;
    value: string | null;
    disabled: boolean;
    error: string | null;
    onRemove: (() => void) | null;
    size?: PickerSize;
    anyAsValue?: boolean;
    clearable?: boolean;
    onChange(folderId: string | null): void;
}

export const FolderPickerControl = createReactiveComponent(function FolderPickerControl(
    props: FolderPickerControlProps
) {
    const { presenter } = useFeature(ReferenceOptionsPresenterFeature);
    const { folders, references, referencesStatus } = presenter.vm;
    const { value, onRemove } = props;
    const [query, setQuery] = useState("");

    if (folders.failed) {
        return (
            <PickerLoadFailed
                label={props.label}
                disabled={props.disabled}
                error={props.error}
                onRetry={() => presenter.retryReferences()}
            />
        );
    }

    const options = folders.items.map(StepFormPickerOption.forFolder);
    const shown = PickerOptions.from(options).filter(query).toArray();
    const selected = StepFormPickerOption.selection({
        id: value,
        kind: "folder",
        known: options,
        references,
        referencesStatus
    });
    const restricted = StepFormPickerOption.isRestrictedFolder(value, folders, references);

    const picker = (
        <WorkflowPicker
            label={props.label}
            description={props.description}
            placeholder={props.placeholder}
            anyLabel={props.anyLabel}
            icon={"folder"}
            value={value}
            selected={selected}
            options={shown}
            onSearch={setQuery}
            onChange={props.onChange}
            disabled={props.disabled || restricted}
            error={props.error}
            size={props.size}
            anyAsValue={props.anyAsValue}
            clearable={props.clearable}
        />
    );

    if (!restricted) {
        return picker;
    }

    return (
        <div className={"flex w-full flex-col gap-xs"}>
            <div className={"flex items-end gap-sm"}>
                <div className={"min-w-0 grow"}>{picker}</div>
                {onRemove !== null && (
                    <Button
                        variant={"ghost"}
                        size={"sm"}
                        text={ASSIGNMENT_FORM_MESSAGES.removeFolder}
                        title={ASSIGNMENT_FORM_MESSAGES.removeFolderTitle}
                        disabled={props.disabled}
                        onClick={onRemove}
                    />
                )}
            </div>
            <FormComponentNote text={ASSIGNMENT_FORM_MESSAGES.restrictedFolderHint} />
        </div>
    );
});
