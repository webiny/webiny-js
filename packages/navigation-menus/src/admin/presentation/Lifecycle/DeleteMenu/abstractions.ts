import { createAbstraction } from "@webiny/feature/admin";
import type { DeletedMenu } from "./DeletedMenu.js";

export type MenuDeletedListener = (menu: DeletedMenu) => void;

export interface MenuDeleteBlockedCopy {
    menuId: string;
    title: string;
    slug: string;
    languageLabel: string;
    canDetach: boolean;
    detachDisabledReason: string | null;
    canDelete: boolean;
    deleteDisabledReason: string | null;
}

export interface MenuDeleteConfirmState {
    kind: "confirm";
    menuId: string;
    title: string;
    slug: string;
    languageLabel: string | null;
    returnTo: MenuDeleteBlockedState | null;
    deleting: boolean;
    error: string | null;
}

export interface MenuDeleteBlockedState {
    kind: "blocked";
    menuId: string;
    title: string;
    copies: MenuDeleteBlockedCopy[];
    canDeleteMenu: boolean;
}

export type MenuDeleteDialogState = MenuDeleteConfirmState | MenuDeleteBlockedState;

export interface DeleteMenuOpenInput {
    menuId: string;
    title: string;
    slug: string;
    languageLabel: string | null;
    copies: MenuDeleteBlockedCopy[];
    onDeleted(menu: DeletedMenu): void;
    resolveCopies?(menuIds: string[]): MenuDeleteBlockedCopy[];
}

export interface MenuDeleteDialogTextsVm {
    title: string;
    text: string | null;
    hint: string | null;
}

export interface DeleteMenuVm {
    dialog: MenuDeleteDialogState | null;
    dialogTexts: MenuDeleteDialogTextsVm | null;
}

export interface IDeleteMenuPresenter {
    vm: DeleteMenuVm;
    open(input: DeleteMenuOpenInput): void;
    confirmDelete(): Promise<void>;
    closeDeleteDialog(): void;
    requestCopyDelete(menuId: string): void;
    requestRootDelete(): void;
    copyDetached(menuId: string): void;
    dispose(): void;
}

export const DeleteMenuPresenter = createAbstraction<IDeleteMenuPresenter>(
    "NavigationMenus/DeleteMenuPresenter"
);

export namespace DeleteMenuPresenter {
    export type Interface = IDeleteMenuPresenter;
    export type Vm = DeleteMenuVm;
    export type OpenInput = DeleteMenuOpenInput;
    export type BlockedCopy = MenuDeleteBlockedCopy;
    export type DialogState = MenuDeleteDialogState;
    export type DialogTexts = MenuDeleteDialogTextsVm;
    export type DeletedListener = MenuDeletedListener;
}
