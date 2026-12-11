import { runInAction } from "mobx";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";
import type { LanguageCopiesListener } from "../LanguageCopies/abstractions.js";
import type { EditorCopiesHost } from "./EditorCopiesHost.js";

/**
 * The editor as a host of the language copies drawer (Decision 5): every copies answer, and a
 * create or mode change, replaces the language switcher's copies and original and, when the open
 * menu is a listed copy, its `record.syncMode` (preflight F3); the drawer asks the editor's dirty
 * state for its own menu (Decision 6); a detach of the open copy reloads the editor (A63).
 */
export class EditorCopies implements LanguageCopiesListener {
    constructor(private readonly host: EditorCopiesHost) {}

    /** A duplicating group's drawer stays closed, as the list's row menu keeps it (Decision 12). */
    open(): void {
        const host = this.host;
        const menuId = host.vm.menuId;
        if (!menuId || host.disposed || host.vm.duplicating) {
            return;
        }
        host.languageCopies.open({ menuId, listener: this });
    }

    copiesRead(data: MenuCopiesData): void {
        this.adopt(data);
    }

    copiesChanged(data: MenuCopiesData): void {
        this.adopt(data);
    }

    /**
     * The drawer's read before this already gave the copies (`copiesRead`); a detach of the open
     * copy loads it again, as an original (A63).
     */
    copyDetached(menuId: string): void {
        const host = this.host;
        if (host.disposed || host.vm.menuId !== menuId) {
            return;
        }
        void host.reload();
    }

    hasUnsavedChanges(menuId: string): boolean {
        const vm = this.host.vm;
        return vm.menuId === menuId && vm.dirty;
    }

    isSaving(): boolean {
        return this.host.vm.saving;
    }

    private adopt(data: MenuCopiesData): void {
        const host = this.host;
        if (host.disposed) {
            return;
        }
        runInAction(() => {
            host.adoptCopies(data);
            const record = host.record;
            if (!record) {
                return;
            }
            const copy = data.copies.find(item => item.menuId === record.menuId);
            if (copy && copy.syncMode !== record.syncMode) {
                host.setRecord({ ...record, syncMode: copy.syncMode });
            }
        });
    }
}
