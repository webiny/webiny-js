import React from "react";
import { Property } from "@webiny/react-properties";
import { useIdGenerator } from "@webiny/react-properties";
import { FieldType } from "~/components/AdvancedSearch/domain/index.js";
import { useInputField } from "~/components/AdvancedSearch/useInputField.js";

export interface FieldRendererConfig {
    name: string;
    element: React.ReactElement;
    type: FieldType;
}

export interface FieldRendererProps {
    name: string;
    element: React.ReactElement;
    type: FieldType;
}

const BaseFieldRenderer = ({ name, type, element }: FieldRendererProps) => {
    const getId = useIdGenerator("advancedSearchFieldRenderer");
    return (
        <Property id="advancedSearch" name={"advancedSearch"}>
            <Property id={getId(name)} name={"fieldRenderers"} array={true}>
                <Property id={getId(name, "name")} name={"name"} value={name} />
                <Property id={getId(name, "element")} name={"element"} value={element} />
                <Property id={getId(name, "type")} name={"type"} value={type} />
            </Property>
        </Property>
    );
};

export const FieldRenderer = Object.assign(BaseFieldRenderer, {
    useInputField,
    FieldType
});
