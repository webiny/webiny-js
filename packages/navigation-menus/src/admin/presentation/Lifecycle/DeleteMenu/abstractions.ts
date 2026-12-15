import { createAbstraction } from "@webiny/feature/admin";
import type { DeletedMenu } from "./DeletedMenu.js";

/** A host's reaction to a delete; gets the deleted menu. */
export type MenuDeletedListener = (menu: DeletedMenu) => void;

export interface MenuDeleteBlockedCopy {
    menuId: string;
    /** The copy's menu title; the dialog line shows its language label as the title. */
    title: string;
    /** The identifier the copy's confirm text names; "" for a copy the host did not load. */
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
    /** The identifier the confirm text names. */
    slug: string;
    /** The language of a copy ("Delete <title> (<language>)?"); null on an original. */
    languageLabel: string | null;
    /** The blocked dialog a copy's confirm returns to after a success or a cancel. */
    returnTo: MenuDeleteBlockedState | null;
    deleting: boolean;
    error: string | null;
}

export interface MenuDeleteBlockedState {
    kind: "blocked";
    menuId: string;
    title: string;
    copies: MenuDeleteBlockedCopy[];
    /** True once no copy is left: "Delete menu" opens the original's confirm. */
    canDeleteMenu: boolean;
}

export type MenuDeleteDialogState = MenuDeleteConfirmState | MenuDeleteBlockedState;

export interface DeleteMenuOpenInput {
    menuId: string;
    title: string;
    slug: string;
    /** The language of a copy; null on an original. */
    languageLabel: string | null;
    /** The original's copies the host knows: any opens the blocked dialog instead of the confirm. */
    copies: MenuDeleteBlockedCopy[];
    /** Called after each successful delete with the deleted menu: a copy or the menu itself. */
    onDeleted(menu: DeletedMenu): void;
    /**
     * The lines of the copies a HasCopies answer names, built by the host from what it loaded.
     * Without it the presenter uses `copies`, and a line with the menu id for the rest.
     */
    resolveCopies?(menuIds: string[]): MenuDeleteBlockedCopy[];
}

export interface MenuDeleteDialogTextsVm {
    title: string;
    /** The blocked dialog's text; null on the confirm, whose text names the identifier. */
    text: string | null;
    /** The blocked dialog's footer hint and disabled "Delete menu" reason; null when it is on. */
    hint: string | null;
}

export interface DeleteMenuVm {
    dialog: MenuDeleteDialogState | null;
    /** The open dialog's texts; null while no dialog is open. */
    dialogTexts: MenuDeleteDialogTextsVm | null;
}

export interface IDeleteMenuPresenter {
    vm: DeleteMenuVm;
    /** Opens the confirm, or the blocked dialog when the input has copies. */
    open(input: DeleteMenuOpenInput): void;
    confirmDelete(): Promise<void>;
    /** A copy's confirm returns to the blocked dialog it came from; anything else closes. */
    closeDeleteDialog(): void;
    /** A copy's delete from the blocked dialog: asks to confirm, then returns there. */
    requestCopyDelete(menuId: string): void;
    /** The blocked dialog's "Delete menu", on once no copy is left. */
    requestRootDelete(): void;
    /** A copy was detached: it leaves the blocked dialog. */
    copyDetached(menuId: string): void;
    /** The host went away: the dialog closes and a delete in flight changes nothing here. */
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
