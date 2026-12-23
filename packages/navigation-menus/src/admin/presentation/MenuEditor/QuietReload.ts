import { makeAutoObservable } from "mobx";
import { runInAction } from "mobx";
import type { GetMenuUseCase } from "~/admin/features/GetMenu/abstractions/index.js";
import type { QuietReloadHost } from "./QuietReloadHost.js";

/**
 * A build ended in a clean latest view: reads the latest revision without the loading
 * overlay and adopts it as a save. The result is dropped when the editor
 * changed meanwhile (an edit, a save, a publish, a dialog, a newer load or the view went
 * away); an error
 * changes nothing. A skipped or dropped reload is owed: the editor runs it once it can.
 */
export class QuietReload {
    owed = false;
    // Each `run` and `forget` takes the next number; an older read is dropped.
    private sequence = 0;

    constructor(
        private readonly host: QuietReloadHost,
        private readonly getMenu: GetMenuUseCase.Interface
    ) {
        makeAutoObservable<QuietReload, "host" | "getMenu" | "sequence">(this, {
            host: false,
            getMenu: false,
            sequence: false
        });
    }

    // The editor holds a newer read or write than any reload asked for so far.
    forget(): void {
        this.sequence += 1;
        this.owed = false;
    }

    async run(): Promise<void> {
        const host = this.host;
        const menuId = host.lastLoadInput?.menuId;
        if (!menuId || host.viewingRevision) {
            return;
        }
        if (!host.canReloadQuietly()) {
            this.owed = true;
            return;
        }
        this.owed = false;
        this.sequence += 1;
        const sequence = this.sequence;
        const tree = host.tree;
        const token = host.token;
        const record = host.record;
        const group = host.group;
        const result = await this.getMenu.execute(menuId, "latest");
        // The quiet reload is best effort; after a failed read the editor keeps what it shows.
        if (sequence !== this.sequence || result.isFail()) {
            return;
        }
        const details = result.value;
        const adopted = runInAction(() => {
            if (host.disposed) {
                return false;
            }
            if (
                host.tree !== tree ||
                // A publish adopted a newer token meanwhile; the read must not roll it back.
                host.token !== token ||
                // A sync mode or identifier change replaced them; the read must not undo it.
                host.record !== record ||
                host.group !== group ||
                !host.canReloadQuietly()
            ) {
                this.owed = true;
                return false;
            }
            host.adoptQuietReload(details);
            return true;
        });
        if (adopted) {
            host.reloadExpandedPreviews();
            host.copyReloaded();
        }
    }
}
