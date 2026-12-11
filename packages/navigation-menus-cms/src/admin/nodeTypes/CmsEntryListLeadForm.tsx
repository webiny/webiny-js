import React from "react";
import type { NodeDataFormProps } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";
import { ModelSelect } from "~/admin/ModelSelect.js";
import { ListModelChange } from "~/admin/domain/ListModelChange.js";

/** The target title is the entries', not the model's name. */
const ignoreModelName = (): void => undefined;

/**
 * The `cmsEntryList` Model, right after Node type (A6, Decision 9). From its props only: the data
 * form's presenter follows `data.modelId`, so this form resolves none.
 */
export const CmsEntryListLeadForm = (props: NodeDataFormProps) => {
    const { data, onChange, errors, readOnly } = props;
    const modelId = typeof data.modelId === "string" ? data.modelId : "";

    const onModel = (next: string) => {
        const change = ListModelChange.from(data, next);
        const nextData = change.next();
        if (nextData !== data) {
            onChange(nextData);
        }
    };

    return (
        <ModelSelect
            value={modelId}
            onChange={onModel}
            onNameChange={ignoreModelName}
            error={errors.modelId}
            readOnly={readOnly}
        />
    );
};

CmsEntryListLeadForm.displayName = "CmsEntryListLeadForm";
