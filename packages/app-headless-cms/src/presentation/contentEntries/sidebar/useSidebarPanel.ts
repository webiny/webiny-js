import { useContext } from "react";
import { useEffect } from "react";
import { useEntrySidebar } from "./useEntrySidebar.js";
import { SidebarPanelContext } from "./SidebarPanelContext.js";

export interface UseSidebarPanelOptions {
    /** The count on the panel's rail button. `0` or `null` shows none. */
    badge?: number | null;
    /** Takes the panel off the rail and out of the column, like comments on a new entry. */
    hidden?: boolean;
}

export interface SidebarPanelHandle {
    name: string;
    isOpen: boolean;
    open: () => void;
    close: () => void;
}

/**
 * For the body of a `Sidebar.Panel`: whether the panel is open, and a way to report its badge and
 * whether it is shown at all. Read in a reactive component, so the body renders again when the
 * panel opens or closes.
 */
export const useSidebarPanel = (options: UseSidebarPanelOptions = {}): SidebarPanelHandle => {
    const context = useContext(SidebarPanelContext);
    if (!context) {
        throw new Error("useSidebarPanel() works only inside the body of a Sidebar.Panel.");
    }
    const sidebar = useEntrySidebar();
    const { name } = context;
    const badge = options.badge ?? null;
    const hidden = options.hidden ?? false;

    useEffect(() => {
        sidebar.setBadge(name, badge);
    }, [name, badge]);

    useEffect(() => {
        sidebar.setHidden(name, hidden);
    }, [name, hidden]);

    return {
        name,
        isOpen: sidebar.isOpen(name),
        open: () => sidebar.open(name),
        close: () => sidebar.close(name)
    };
};
