import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { useFeature } from "@webiny/app";
import type { PickerFieldIcon } from "~/admin/components/picker/PickerFieldIcon.js";
import type { PickerSize } from "~/admin/components/picker/PickerSize.js";
import { WorkflowPicker } from "~/admin/components/picker/WorkflowPicker.js";
import type { WorkflowUserSummary } from "~/admin/editor/domain/types.js";
import { ReferenceOptionsPresenterFeature } from "~/admin/editor/presentation/referenceOptions/feature.js";
import { StepFormPickerOption } from "../StepFormPickerOption.js";
import { PickerLoadFailed } from "./PickerLoadFailed.js";

export interface UserPickerControlProps {
    label: string;
    description?: string;
    required?: boolean;
    placeholder: string;
    anyLabel: string | null;
    value: string | null;
    teamNames: ReadonlyMap<string, string>;
    disabled: boolean;
    error: string | null;
    icon?: PickerFieldIcon;
    size?: PickerSize;
    anyAsValue?: boolean;
    clearable?: boolean;
    onChange(userId: string | null): void;
}

export const UserPickerControl = createReactiveComponent(function UserPickerControl(
    props: UserPickerControlProps
) {
    const { presenter } = useFeature(ReferenceOptionsPresenterFeature);
    const { users, references, referencesStatus } = presenter.vm;
    const { teamNames, value } = props;

    if (users.failed) {
        return (
            <PickerLoadFailed
                label={props.label}
                required={props.required}
                disabled={props.disabled}
                error={props.error}
                onRetry={() => presenter.retryUsers()}
            />
        );
    }

    const toOption = (user: WorkflowUserSummary) => StepFormPickerOption.forUser(user, teamNames);
    const options = users.items.map(toOption);
    const chosen = users.selected.map(toOption);
    const known = [...chosen, ...options];
    const selected = StepFormPickerOption.selection({
        id: value,
        kind: "user",
        known,
        references,
        referencesStatus
    });

    return (
        <WorkflowPicker
            label={props.label}
            description={props.description}
            required={props.required}
            placeholder={props.placeholder}
            anyLabel={props.anyLabel}
            value={value}
            selected={selected}
            options={options}
            onSearch={query => presenter.searchUsers(query)}
            onChange={props.onChange}
            disabled={props.disabled}
            error={props.error}
            icon={props.icon}
            size={props.size}
            anyAsValue={props.anyAsValue}
            clearable={props.clearable}
        />
    );
});
