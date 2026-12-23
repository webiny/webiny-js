import type { NodeTypeGroup } from "~/admin/presentation/MenuEditor/EditorNodeTypeGroups.js";

export interface AddNodeDialogVm {
    search: string;
    placeholder: string;
    groups: NodeTypeGroup[];
}

export interface IAddNodeDialogPresenter {
    vm: AddNodeDialogVm;
    setSearch(text: string): void;
    reset(): void;
}

export namespace AddNodeDialogPresenter {
    export type Interface = IAddNodeDialogPresenter;
    export type ViewModel = AddNodeDialogVm;
}
