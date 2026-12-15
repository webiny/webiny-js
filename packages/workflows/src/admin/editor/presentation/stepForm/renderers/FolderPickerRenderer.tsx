import React from "react";
import { createFieldRenderer } from "@webiny/app-admin/features/formModel/createFieldRenderer.js";
import { ASSIGNMENT_FORM_MESSAGES } from "../assignmentFormMessages.js";
import { FolderPickerControl } from "../components/FolderPickerControl.js";
import "../stepFormRendererNames.js";

export const FolderPickerRenderer = createFieldRenderer<"workflowFolderPicker">(({ field }) => {
    const invalid = field.validation.isValid === false;
    const error = invalid ? (field.validation.message ?? null) : null;
    const value = typeof field.value === "string" && field.value !== "" ? field.value : null;

    return (
        <FolderPickerControl
            label={field.label ?? ""}
            description={field.description}
            placeholder={ASSIGNMENT_FORM_MESSAGES.searchFoldersPlaceholder}
            anyLabel={ASSIGNMENT_FORM_MESSAGES.anyFolder}
            value={value}
            disabled={field.disabled}
            error={error}
            onRemove={() => field.onChange(null)}
            onChange={folderId => field.onChange(folderId)}
        />
    );
});
