import { useContext } from "react";
import { useEffect } from "react";
import { useEntrySidebar } from "./useEntrySidebar.js";
import { SidebarPanelContext } from "./SidebarPanelContext.js";

export interface UseSidebarPanelOptions {
    /** The count on the panel's rail button. `0` or `null` shows none. */
    badge?: number | null;
    /**
     * Takes the panel off the rail and out of the column, for a panel that never applies here,
     * like comments on a model without them.
     */
    hidden?: boolean;
    /**
     * Why the panel cannot open yet, like comments on an entry that is not saved. The rail button
     * stays, greyed out, with this as its tooltip. `null` or an empty string enables it.
     */
    disabled?: string | null;
}

export interface SidebarPanelHandle {
    name: string;
    isOpen: boolean;
    open: () => void;
    close: () => void;
}

/**
 * For the body of a `Sidebar.Panel`: whether the panel is open, and a way to report its badge,
 * whether it is shown at all, and why it cannot open yet. Read in a reactive component, so the body renders again when the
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
    const disabled = options.disabled || null;

    useEffect(() => {
        sidebar.setBadge(name, badge);
    }, [name, badge]);

    useEffect(() => {
        sidebar.setHidden(name, hidden);
    }, [name, hidden]);

    useEffect(() => {
        sidebar.setDisabled(name, disabled);
    }, [name, disabled]);

    return {
        name,
        isOpen: sidebar.isOpen(name),
        open: () => sidebar.open(name),
        close: () => sidebar.close(name)
    };
};
