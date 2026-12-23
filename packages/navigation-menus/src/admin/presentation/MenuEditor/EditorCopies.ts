import { runInAction } from "mobx";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";
import type { LanguageCopiesPresenter } from "~/admin/presentation/LanguageCopies/abstractions.js";
import type { EditorCopiesHost } from "./EditorCopiesHost.js";

export class EditorCopies implements LanguageCopiesPresenter.Listener {
    constructor(private readonly host: EditorCopiesHost) {}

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

    /*
     * The drawer's read before this already gave the copies (`copiesRead`); a detached copy loads
     * again, as an original.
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
