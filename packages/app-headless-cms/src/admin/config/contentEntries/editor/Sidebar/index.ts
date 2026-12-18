import { SidebarPanel } from "./SidebarPanel.js";
import { SidebarButton } from "./SidebarButton.js";
import { RailButton } from "~/presentation/contentEntries/sidebar/RailButton.js";
import { PanelActions } from "~/presentation/contentEntries/sidebar/PanelActions.js";

export type { SidebarPanelConfig, SidebarPanelProps, SidebarGroup } from "./SidebarPanel.js";
export type { SidebarButtonConfig, SidebarButtonProps } from "./SidebarButton.js";
export type { RailButtonProps } from "~/presentation/contentEntries/sidebar/RailButton.js";

/** The entry editor's sidebar: a rail on the right with panels and buttons. */
export const Sidebar = {
    Panel: SidebarPanel,
    Button: SidebarButton,
    RailButton,
    PanelActions
};
