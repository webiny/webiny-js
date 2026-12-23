import { makeAutoObservable } from "mobx";
import { computed } from "mobx";
import { runInAction } from "mobx";
import { DeleteMenuUseCase } from "~/admin/features/DeleteMenu/abstractions/index.js";
import { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
import { DeleteMenuPresenter as Abstraction } from "./abstractions.js";
import type { DeleteMenuOpenInput } from "./abstractions.js";
import type { DeleteMenuVm } from "./abstractions.js";
import type { MenuDeleteBlockedCopy } from "./abstractions.js";
import type { MenuDeleteBlockedState } from "./abstractions.js";
import type { MenuDeleteDialogState } from "./abstractions.js";
import { BlockedCopy } from "./BlockedCopy.js";
import { DeletedMenu } from "./DeletedMenu.js";
import { MenuDeleteDialogTexts } from "./MenuDeleteDialogTexts.js";

/**
 * The delete dialogs of a menu: the confirm, and for an original with copies the
 * blocked dialog with each copy's own delete. The list and the editor each inject their own.
 */
class DeleteMenuPresenterImpl implements Abstraction.Interface {
    private dialog: MenuDeleteDialogState | null = null;
    private input: DeleteMenuOpenInput | null = null;
    /** Bumped by `open` and `dispose`: a delete answering after either changes no dialog. */
    private session = 0;

    constructor(
        private readonly deleteMenu: DeleteMenuUseCase.Interface,
        private readonly permissions: NavigationMenuPermissions.Interface
    ) {
        makeAutoObservable<DeleteMenuPresenterImpl, "deleteMenu" | "permissions" | "input">(this, {
            vm: computed,
            deleteMenu: false,
            permissions: false,
            input: false
        });
    }

    get vm(): DeleteMenuVm {
        const dialog = this.dialog;
        if (!dialog) {
            return { dialog, dialogTexts: null };
        }
        const texts = MenuDeleteDialogTexts.from(dialog);
        return { dialog, dialogTexts: texts.toVm() };
    }

    open(input: DeleteMenuOpenInput): void {
        this.session++;
        this.input = input;
        // No copy known: confirm; the server still answers HasCopies.
        if (input.copies.length > 0) {
            const copies = [...input.copies];
            copies.sort((a, b) => a.languageLabel.localeCompare(b.languageLabel));
            this.dialog = this.blockedState(copies);
            return;
        }
        this.dialog = {
            kind: "confirm",
            menuId: input.menuId,
            title: input.title,
            slug: input.slug,
            languageLabel: input.languageLabel,
            returnTo: null,
            deleting: false,
            error: null
        };
    }

    requestCopyDelete(menuId: string): void {
        const dialog = this.dialog;
        if (!dialog || dialog.kind !== "blocked") {
            return;
        }
        const copy = dialog.copies.find(item => item.menuId === menuId);
        if (!copy || !copy.canDelete) {
            return;
        }
        this.dialog = {
            kind: "confirm",
            menuId,
            title: copy.title,
            slug: copy.slug,
            languageLabel: copy.languageLabel || null,
            returnTo: dialog,
            deleting: false,
            error: null
        };
    }

    requestRootDelete(): void {
        const dialog = this.dialog;
        const input = this.input;
        if (!input || !dialog || dialog.kind !== "blocked" || !dialog.canDeleteMenu) {
            return;
        }
        this.dialog = {
            kind: "confirm",
            menuId: input.menuId,
            title: input.title,
            slug: input.slug,
            languageLabel: null,
            returnTo: null,
            deleting: false,
            error: null
        };
    }

    async confirmDelete(): Promise<void> {
        const dialog = this.dialog;
        const input = this.input;
        if (!input || !dialog || dialog.kind !== "confirm" || dialog.deleting) {
            return;
        }
        const session = this.session;
        this.dialog = { ...dialog, deleting: true, error: null };

        const result = await this.deleteMenu.execute(dialog.menuId);
        if (result.isFail()) {
            const error = result.error;
            if (session !== this.session) {
                return;
            }
            runInAction(() => {
                if (error.is("NavigationMenus/Menu/HasCopies")) {
                    const copyIds = error.data?.copyIds;
                    let ids: string[] = [];
                    if (Array.isArray(copyIds)) {
                        ids = copyIds.filter((id): id is string => typeof id === "string");
                    }
                    const copies = this.serverCopies(ids);
                    this.dialog = this.blockedState(copies);
                    return;
                }
                this.dialog = { ...dialog, deleting: false, error: error.message };
            });
            return;
        }

        // The host went away or opened another menu: a late answer changes nothing.
        if (session !== this.session) {
            return;
        }
        runInAction(() => {
            const returnTo = dialog.returnTo;
            if (!returnTo) {
                this.dialog = null;
                return;
            }
            const copies = returnTo.copies.filter(copy => copy.menuId !== dialog.menuId);
            this.dialog = this.blockedState(copies);
        });
        const deleted = DeletedMenu.from(dialog.menuId, dialog.title, dialog.languageLabel);
        input.onDeleted(deleted);
    }

    closeDeleteDialog(): void {
        const dialog = this.dialog;
        // A copy's confirm returns to the blocked dialog it came from.
        if (dialog?.kind === "confirm") {
            // A close while deleting is ignored: the write is in flight.
            if (dialog.deleting) {
                return;
            }
            this.dialog = dialog.returnTo;
            return;
        }
        this.dialog = null;
    }

    copyDetached(menuId: string): void {
        const dialog = this.dialog;
        if (dialog?.kind !== "blocked") {
            return;
        }
        const copies = dialog.copies.filter(copy => copy.menuId !== menuId);
        this.dialog = this.blockedState(copies);
    }

    dispose(): void {
        this.session++;
        this.dialog = null;
        this.input = null;
    }

    /** The blocked dialog of the open menu; "Delete menu" is on once no copy is left. */
    private blockedState(copies: MenuDeleteBlockedCopy[]): MenuDeleteBlockedState {
        return {
            kind: "blocked",
            menuId: this.input?.menuId ?? "",
            title: this.input?.title ?? "",
            copies,
            canDeleteMenu: copies.length === 0
        };
    }

    /**
     * The server's copies: the host's own lines when it resolves them, else the lines it gave,
     * else a line with the menu id only.
     */
    private serverCopies(menuIds: string[]): MenuDeleteBlockedCopy[] {
        const resolveCopies = this.input?.resolveCopies;
        if (resolveCopies) {
            const resolved = resolveCopies(menuIds);
            return resolved.sort((a, b) => a.languageLabel.localeCompare(b.languageLabel));
        }
        const known = this.input?.copies ?? [];
        const permissions = {
            canCreate: this.permissions.canCreate("menu"),
            canEdit: this.permissions.canEdit("menu"),
            canDelete: this.permissions.canDelete("menu")
        };
        const copies = menuIds.map(menuId => {
            const copy = known.find(item => item.menuId === menuId);
            if (copy) {
                return copy;
            }
            return BlockedCopy.unknown(menuId, permissions).toCopy();
        });
        return copies.sort((a, b) => a.languageLabel.localeCompare(b.languageLabel));
    }
}

export const DeleteMenuPresenter = Abstraction.createImplementation({
    implementation: DeleteMenuPresenterImpl,
    dependencies: [DeleteMenuUseCase, NavigationMenuPermissions]
});
