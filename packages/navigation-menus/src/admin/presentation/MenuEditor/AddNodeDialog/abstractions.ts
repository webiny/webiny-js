import type { NodeTypeGroup } from "~/admin/presentation/MenuEditor/EditorNodeTypeGroups.js";

export interface AddNodeDialogVm {
    search: string;
    /** "Search <count> types", also the search input's label. */
    placeholder: string;
    /** The types whose label holds the search, grouped as `EditorNodeTypeGroups.of` groups them. */
    groups: NodeTypeGroup[];
}

export interface IAddNodeDialogPresenter {
    vm: AddNodeDialogVm;
    setSearch(text: string): void;
    /** Clears the search: the dialog opens, closes or the editor loads or goes away. */
    reset(): void;
}

export namespace AddNodeDialogPresenter {
    export type Interface = IAddNodeDialogPresenter;
    export type ViewModel = AddNodeDialogVm;
}
