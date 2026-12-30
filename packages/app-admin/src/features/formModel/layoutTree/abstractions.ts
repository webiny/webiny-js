import { createAbstraction } from "@webiny/feature/admin";
import type { IFormVM } from "../abstractions.js";
import type { LayoutTreeNodeKind } from "./LayoutTree.js";
import type { ILayoutTreeLabelMatch } from "./LayoutTree.js";
import type { LayoutTreeChanges } from "./LayoutTree.js";
import type { LayoutTreeChangeKind } from "./LayoutTree.js";

export interface ILayoutTreeItemViewModel {
    id: string;
    kind: LayoutTreeNodeKind;
    label: string;
    /** The first occurrence of the search text in `label`, or `null`. */
    match: ILayoutTreeLabelMatch | null;
    fieldType?: string;
    isTemplated?: boolean;
    /** This node's own validation message. */
    error?: string;
    /** True when this node or anything under it has a validation error. */
    hasErrors: boolean;
    /** How this node's value changed. Set only while the tree is given changes. */
    change?: LayoutTreeChangeKind;
    /** True when this node or anything under it changed. */
    hasChanges: boolean;
    /** How many nodes under this one changed. */
    changeCount: number;
    hasChildren: boolean;
    open: boolean;
    /** False while searching: every container that holds a match is shown open. */
    canToggle: boolean;
    selected: boolean;
    children: ILayoutTreeItemViewModel[];
}

export interface ILayoutTreeViewModel {
    query: string;
    items: ILayoutTreeItemViewModel[];
    /** Set when a search matches no field. */
    emptyMessage: string | null;
    /** True while the tree is given changes to mark. */
    hasChanges: boolean;
    /** The number of changed nodes in the whole tree. */
    changeCount: number;
    /** True while only the changed nodes are shown. */
    changedOnly: boolean;
}

export interface ILayoutTreePresenter {
    readonly vm: ILayoutTreeViewModel;
    /**
     * The form the tree shows. The form view model is a new object whenever the form changes shape
     * (a list item added), so this keeps what is collapsed and selected: node ids are field paths.
     */
    setForm(form: IFormVM | null): void;
    /**
     * Marks the nodes at the changed paths, and the containers above them. `null` clears the
     * marks. The caller owns them: `dispose()` keeps them, so the tree is marked again when it
     * mounts again.
     */
    setChanges(changes: LayoutTreeChanges | null): void;
    /** Shows only the changed nodes and the containers above them, or every node again. */
    setChangedOnly(changedOnly: boolean): void;
    /** Shows only the nodes whose label contains `query`, with the containers above them. */
    setQuery(query: string): void;
    toggle(id: string): void;
    /** Selects the node and scrolls the form to it, opening its tab on the way. */
    select(id: string): void;
    /** Forgets the form, the search, and what was collapsed and selected. Keeps the changes. */
    dispose(): void;
}

export const LayoutTreePresenter = createAbstraction<ILayoutTreePresenter>(
    "FormModel/LayoutTreePresenter"
);

export namespace LayoutTreePresenter {
    export type Interface = ILayoutTreePresenter;
    export type ViewModel = ILayoutTreeViewModel;
    export type ItemViewModel = ILayoutTreeItemViewModel;
    /** Where the search text sits in a label, so the view can draw it in bold. */
    export type LabelMatch = ILayoutTreeLabelMatch;
    export type Changes = LayoutTreeChanges;
    export type ChangeKind = LayoutTreeChangeKind;
}
