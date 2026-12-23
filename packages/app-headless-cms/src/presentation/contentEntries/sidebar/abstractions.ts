import { createAbstraction } from "@webiny/feature/admin";

/** Where a panel's button sits on the rail. Each group shows at most one open panel. */
export type EntrySidebarGroup = "top" | "bottom";

/** A panel as the sidebar knows it: its name, its rail group and whether it starts open. */
export interface IEntrySidebarPanelDefinition {
    name: string;
    group: EntrySidebarGroup;
    defaultOpen: boolean;
}

export interface IEntrySidebarPanelViewModel {
    name: string;
    /** Open, as the user left it or as the panel starts. A hidden panel can be open too. */
    open: boolean;
    /** Set by the panel itself, like comments on a model without them. Not on the rail. */
    hidden: boolean;
    /**
     * Why the panel cannot open yet, like comments on an entry that is not saved, or `null`. Its
     * rail button shows, greyed out, with the reason as its tooltip.
     */
    disabled: string | null;
    /** The count on the panel's rail button, or `null` for none. */
    badge: number | null;
    /** The panel's share of the column's height, against the other open panels. */
    weight: number;
}

export interface IEntrySidebarViewModel {
    /** Every panel, in rail order. */
    panels: IEntrySidebarPanelViewModel[];
    /** The panels shown in the column: open, not hidden and not disabled, in rail order. */
    shown: string[];
}

/**
 * The entry editor's sidebar: which of its panels are open, and how the column's height is split
 * between them. The open states and the split are kept per browser, so the editor opens the way it
 * was left.
 */
export interface IEntrySidebarPresenter {
    readonly vm: IEntrySidebarViewModel;
    /** Takes the panels the editor config registers, in rail order. */
    define(panels: IEntrySidebarPanelDefinition[]): void;
    isOpen(name: string): boolean;
    /**
     * Opens the panel and closes the open panel of its group, if there is one. Does nothing while
     * the panel is disabled.
     */
    open(name: string): void;
    close(name: string): void;
    toggle(name: string): void;
    setHidden(name: string, hidden: boolean): void;
    setDisabled(name: string, reason: string | null): void;
    setBadge(name: string, badge: number | null): void;
    /** Moves height between two neighbouring open panels. The weights are the new ones. */
    resize(weights: Record<string, number>): void;
}

export const EntrySidebarPresenter = createAbstraction<IEntrySidebarPresenter>(
    "CmsContentEntries/EntrySidebarPresenter"
);

export namespace EntrySidebarPresenter {
    export type Interface = IEntrySidebarPresenter;
    export type ViewModel = IEntrySidebarViewModel;
    export type PanelViewModel = IEntrySidebarPanelViewModel;
    export type PanelDefinition = IEntrySidebarPanelDefinition;
}
