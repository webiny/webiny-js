import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { useFeature } from "@webiny/app";
import type { PickerFieldIcon } from "~/admin/components/picker/PickerFieldIcon.js";
import type { PickerSize } from "~/admin/components/picker/PickerSize.js";
import { WorkflowPicker } from "~/admin/components/picker/WorkflowPicker.js";
import type { WorkflowUserSummary } from "~/admin/editor/domain/types.js";
import { ReferenceOptionsPresenterFeature } from "~/admin/editor/presentation/referenceOptions/feature.js";
import { getReferenceSelection } from "../getReferenceSelection.js";
import { toUserPickerOption } from "../toUserPickerOption.js";
import { PickerLoadFailed } from "./PickerLoadFailed.js";

export interface UserPickerControlProps {
    label: string;
    description?: string;
    required?: boolean;
    placeholder: string;
    // The clear row (`Anyone`) or null for none.
    anyLabel: string | null;
    value: string | null;
    // The names of the teams the form knows, for the sub line of a user.
    teamNames: ReadonlyMap<string, string>;
    disabled: boolean;
    error: string | null;
    // The leading icon of the field; the picker's default when not set.
    icon?: PickerFieldIcon;
    // The height of the field; the picker's default (`lg`) when not set.
    size?: PickerSize;
    // Show the clear row's label as the value while nothing is chosen (see `WorkflowPicker`).
    anyAsValue?: boolean;
    // Whether a chosen value has the × button; the picker's default (true) when not set.
    clearable?: boolean;
    onChange(userId: string | null): void;
}

/*
 * A single user picker (R307, R315, D117): the user search results as options, the saved value
 * resolved by id when no search result or pick holds it (a deleted user shows as muted `Deleted
 * user`). A failed list shows the options banner with `Try again` in place of the picker.
 */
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

    const toOption = (user: WorkflowUserSummary) => toUserPickerOption(user, teamNames);
    const options = users.items.map(toOption);
    const chosen = users.selected.map(toOption);
    const known = [...chosen, ...options];
    const selected = getReferenceSelection({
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
