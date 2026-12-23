import React from "react";
import { Property } from "@webiny/react-properties";
import { useIdGenerator } from "@webiny/react-properties";
import { IsApplicableToCurrentModel } from "~/admin/config/IsApplicableToCurrentModel.js";

/** Where on the rail an item sits: under the line at the top, or at the bottom. */
export type SidebarGroup = "top" | "bottom";

export interface SidebarPanelConfig {
    name: string;
    label: string;
    icon: React.ReactElement;
    group: SidebarGroup;
    element: React.ReactElement;
    defaultOpen: boolean;
}

export interface SidebarPanelProps {
    name: string;
    /** The panel's header and the rail button's tooltip. Required unless `remove` is set. */
    label?: string;
    /** The rail button's icon, also shown in the header. Required unless `remove` is set. */
    icon?: React.ReactElement;
    /** Default `"top"`. */
    group?: SidebarGroup;
    /**
     * The panel's body. It stays mounted while the panel is closed, so it keeps its state and can
     * report a badge; `useSidebarPanel` tells it whether it is open.
     */
    element?: React.ReactElement;
    /** Whether the panel is open the first time the editor is used. Default `false`. */
    defaultOpen?: boolean;
    modelIds?: string[];
    before?: string;
    after?: string;
    remove?: boolean;
}

/**
 * A panel in the entry editor's sidebar: a button on the rail, and a section in the column beside
 * it while open. Open panels stack in rail order and share the column's height.
 */
export const SidebarPanel = ({
    name,
    label,
    icon,
    group = "top",
    element,
    defaultOpen = false,
    modelIds = [],
    before,
    after,
    remove = false
}: SidebarPanelProps) => {
    const getId = useIdGenerator("sidebarPanel");

    const placeBefore = before !== undefined ? getId(before) : undefined;
    const placeAfter = after !== undefined ? getId(after) : undefined;

    return (
        <IsApplicableToCurrentModel modelIds={modelIds}>
            <Property
                id={getId(name)}
                name={"sidebarPanels"}
                array={true}
                before={placeBefore}
                after={placeAfter}
                remove={remove}
            >
                <Property id={getId(name, "name")} name={"name"} value={name} />
                <Property id={getId(name, "label")} name={"label"} value={label ?? name} />
                <Property id={getId(name, "icon")} name={"icon"} value={icon} />
                <Property id={getId(name, "group")} name={"group"} value={group} />
                <Property id={getId(name, "element")} name={"element"} value={element} />
                <Property
                    id={getId(name, "defaultOpen")}
                    name={"defaultOpen"}
                    value={defaultOpen}
                />
            </Property>
        </IsApplicableToCurrentModel>
    );
};
