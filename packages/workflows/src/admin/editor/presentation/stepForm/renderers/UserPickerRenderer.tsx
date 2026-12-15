import React from "react";
import { createFieldRenderer } from "@webiny/app-admin/features/formModel/createFieldRenderer.js";
import { ASSIGNMENT_FORM_MESSAGES } from "../assignmentFormMessages.js";
import { UserPickerControl } from "../components/UserPickerControl.js";
import { StepFormPickerOption } from "../StepFormPickerOption.js";
import { useFeature } from "@webiny/app";
import { ReferenceOptionsPresenterFeature } from "~/admin/editor/presentation/referenceOptions/feature.js";
import { StepDrawerPresenterFeature } from "~/admin/editor/presentation/stepDrawer/feature.js";
import "../stepFormRendererNames.js";

/*
 * A single user (R285, R307): the `user` ui hint of an Automation setting, a `text` field holding
 * the user id. It reads the user search and the resolved references from the options the drawer
 * provides; the label, description, required marker, disabled flag and error come from the field.
 */
export const UserPickerRenderer = createFieldRenderer<"workflowUserPicker">(({ field }) => {
    const { presenter: referenceOptions } = useFeature(ReferenceOptionsPresenterFeature);
    const { presenter: drawer } = useFeature(StepDrawerPresenterFeature);
    const { teams, references } = referenceOptions.vm;
    const invalid = field.validation.isValid === false;
    const error = invalid ? (field.validation.message ?? null) : null;
    const value = typeof field.value === "string" && field.value !== "" ? field.value : null;
    const teamNames = StepFormPickerOption.teamNames(
        teams.options,
        drawer.vm.selectedTeams,
        references
    );

    return (
        <UserPickerControl
            label={field.label ?? ""}
            description={field.description}
            required={field.required}
            placeholder={ASSIGNMENT_FORM_MESSAGES.searchUsersPlaceholder}
            anyLabel={null}
            value={value}
            teamNames={teamNames}
            disabled={field.disabled}
            error={error}
            onChange={id => field.onChange(id)}
        />
    );
});
