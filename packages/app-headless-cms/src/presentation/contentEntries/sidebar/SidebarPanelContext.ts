import { createContext } from "react";

export interface ISidebarPanelContext {
    /** The panel's name, as registered with `Sidebar.Panel`. */
    name: string;
    /** Where `Sidebar.PanelActions` puts its buttons: the panel's header. `null` without one. */
    actionsSlot: HTMLElement | null;
}

export const SidebarPanelContext = createContext<ISidebarPanelContext | null>(null);
