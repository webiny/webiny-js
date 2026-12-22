import React from "react";
import type { NodeDataFormProps } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";
import { ModelSelect } from "~/admin/ModelSelect.js";

export const CmsModelForm = (props: NodeDataFormProps) => {
    const { data, onChange, errors, readOnly, onTargetTitle } = props;
    const modelId = typeof data.modelId === "string" ? data.modelId : "";

    return (
        <ModelSelect
            value={modelId}
            onChange={(next, name) => onChange({ ...data, modelId: next }, name)}
            onNameChange={onTargetTitle}
            error={errors.modelId}
            readOnly={readOnly}
        />
    );
};
