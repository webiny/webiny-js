import React from "react";
import { useContext } from "react";
import { createPortal } from "react-dom";
import { SidebarPanelContext } from "./SidebarPanelContext.js";

/**
 * Buttons for the header of the `Sidebar.Panel` it is rendered in, before the collapse button.
 * Rendered from the panel's body, so they read the body's state.
 */
export const PanelActions = ({ children }: { children: React.ReactNode }) => {
    const context = useContext(SidebarPanelContext);
    if (!context?.actionsSlot) {
        return null;
    }
    return createPortal(children, context.actionsSlot);
};
