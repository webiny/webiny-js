import { runInAction } from "mobx";
import type { GetMenuUseCase } from "~/admin/features/GetMenu/abstractions.js";
import type { QuietReloadHost } from "./QuietReloadHost.js";

/**
 * A build ended in a clean latest view: reads the latest revision without the loading
 * overlay and adopts it as a save (Decision 5). The result is dropped when the editor
 * changed meanwhile (an edit, a save, a publish, a dialog or a newer load); an error
 * changes nothing.
 */
export class QuietReload {
    constructor(
        private readonly host: QuietReloadHost,
        private readonly getMenu: GetMenuUseCase.Interface
    ) {}

    async run(): Promise<void> {
        const host = this.host;
        const menuId = host.lastLoadInput?.menuId;
        if (!menuId || host.viewingRevision || !host.canReloadQuietly()) {
            return;
        }
        const sequence = host.loadSequence;
        const tree = host.tree;
        const token = host.token;
        const result = await this.getMenu.execute(menuId, "latest");
        if (result.isFail()) {
            // The quiet reload is best effort; the editor keeps what it shows.
            return;
        }
        const details = result.value;
        const adopted = runInAction(() => {
            if (
                sequence !== host.loadSequence ||
                host.tree !== tree ||
                // A publish adopted a newer token meanwhile; the read must not roll it back.
                host.token !== token ||
                !host.canReloadQuietly()
            ) {
                return false;
            }
            host.adoptQuietReload(details);
            return true;
        });
        if (adopted) {
            void host.generated.refresh(host.generatedRowsInput());
        }
    }
}
