import React from "react";
import { Property } from "@webiny/react-properties";
import { useIdGenerator } from "@webiny/react-properties";
import { IsApplicableToCurrentModel } from "~/admin/config/IsApplicableToCurrentModel.js";

export interface SidebarButtonConfig {
    name: string;
    element: React.ReactElement;
}

export interface SidebarButtonProps {
    name: string;
    /**
     * The button, usually a `Sidebar.RailButton` that reads its state from hooks. It can render
     * `null` to leave the rail without it, like the preview button for a model without a preview.
     */
    element?: React.ReactElement;
    modelIds?: string[];
    before?: string;
    after?: string;
    remove?: boolean;
}

/**
 * A button on the entry editor's sidebar rail that does something other than open a panel, like
 * the preview's. Buttons sit at the top of the rail, above the line, and opening or closing a panel
 * does not change them.
 */
export const SidebarButton = ({
    name,
    element,
    modelIds = [],
    before,
    after,
    remove = false
}: SidebarButtonProps) => {
    const getId = useIdGenerator("sidebarButton");

    const placeBefore = before !== undefined ? getId(before) : undefined;
    const placeAfter = after !== undefined ? getId(after) : undefined;

    return (
        <IsApplicableToCurrentModel modelIds={modelIds}>
            <Property
                id={getId(name)}
                name={"sidebarButtons"}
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
