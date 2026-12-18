import React from "react";
import { Property } from "@webiny/react-properties";
import { useIdGenerator } from "@webiny/react-properties";
import { IsApplicableToCurrentModel } from "~/admin/config/IsApplicableToCurrentModel.js";

export interface PanelConfig {
    name: string;
    element: React.ReactElement;
}

export interface PanelProps {
    name: string;
    before?: string;
    after?: string;
    remove?: boolean;
    modelIds?: string[];
    /**
     * Rendered on the right of the form, full height. The element sizes itself; a collapsible one
     * is a `CollapsibleSidePanel` with `side="right"`.
     */
    element: React.ReactElement;
}

/** A panel on the right side of the entry editor, beside the form. */
export const Panel = ({
    name,
    before,
    after,
    remove = false,
    element,
    modelIds = []
}: PanelProps) => {
    const getId = useIdGenerator("panel");

    const placeBefore = before !== undefined ? getId(before) : undefined;
    const placeAfter = after !== undefined ? getId(after) : undefined;

    return (
        <IsApplicableToCurrentModel modelIds={modelIds}>
            <Property
                id={getId(name)}
                name={"panels"}
                array={true}
                before={placeBefore}
                after={placeAfter}
                remove={remove}
            >
                <Property id={getId(name, "name")} name={"name"} value={name} />
                <Property id={getId(name, "element")} name={"element"} value={element} />
            </Property>
        </IsApplicableToCurrentModel>
    );
};
