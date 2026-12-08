import React from "react";
import { AcoConfig } from "@webiny/app-aco";
import { type AdvancedSearchFieldRendererConfig as FieldRendererConfig } from "@webiny/app-aco";
import { useModel } from "~/admin/components/ModelProvider/index.js";

const { AdvancedSearch } = AcoConfig;

export type { FieldRendererConfig };

export interface FieldRendererProps extends React.ComponentProps<
    typeof AcoConfig.AdvancedSearch.FieldRenderer
> {
    modelIds?: string[];
}

const BaseFieldRenderer = ({ modelIds = [], ...props }: FieldRendererProps) => {
    const { model } = useModel();

    if (modelIds.length > 0 && !modelIds.includes(model.modelId)) {
        return null;
    }

    return <AdvancedSearch.FieldRenderer {...props} />;
};

export const FieldRenderer = Object.assign(BaseFieldRenderer, {
    useInputField: AdvancedSearch.FieldRenderer.useInputField,
    FieldType: AdvancedSearch.FieldRenderer.FieldType
});
