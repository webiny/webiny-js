import type { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { ChangeMenuSyncModeUseCase } from "~/admin/features/ChangeMenuSyncMode/abstractions/index.js";
import { CreateMenuCopyUseCase } from "~/admin/features/CreateMenuCopy/abstractions/index.js";
import { DetachMenuCopyUseCase } from "~/admin/features/DetachMenuCopy/abstractions/index.js";
import { GetMenuSourceChangesUseCase } from "~/admin/features/GetMenuSourceChanges/abstractions/index.js";
import { PreviewMenuCopyUseCase } from "~/admin/features/PreviewMenuCopy/abstractions/index.js";
import { SyncMenuCopyUseCase } from "~/admin/features/SyncMenuCopy/abstractions/index.js";
import { DetachCopyPresenter } from "~/admin/presentation/Lifecycle/DetachCopy/DetachCopyPresenter.js";
import { DeleteMenuUseCase } from "~/admin/features/DeleteMenu/abstractions/index.js";
import { DeleteMenuPresenter } from "~/admin/presentation/Lifecycle/DeleteMenu/DeleteMenuPresenter.js";

const NOT_EXPECTED = "Not expected in this test.";

/**
 * The language copies drawer's write and preview use cases for editor tests that never open the
 * drawer: each answers a failed `Result`. Registers `DetachCopyPresenter` too, the
 * drawer's and the editor's Detach dialog, and the editor's `DeleteMenuPresenter` with a
 * failing `DeleteMenuUseCase`. The tests register `GetMenuCopiesUseCase`,
 * `CheckMenuSlugUseCase`, `MenuBuildMessages` and `NavigationMenuPermissions` themselves.
 */
export const registerLanguageCopiesFakes = (container: Container): void => {
    const fail = async () => Result.fail(new DomainError({ message: NOT_EXPECTED }));
    container.registerInstance(CreateMenuCopyUseCase, {
        execute: fail
    } as unknown as CreateMenuCopyUseCase.Interface);
    container.registerInstance(PreviewMenuCopyUseCase, {
        execute: fail
    } as unknown as PreviewMenuCopyUseCase.Interface);
    container.registerInstance(ChangeMenuSyncModeUseCase, {
        execute: fail
    } as unknown as ChangeMenuSyncModeUseCase.Interface);
    container.registerInstance(SyncMenuCopyUseCase, {
        execute: fail
    } as unknown as SyncMenuCopyUseCase.Interface);
    container.registerInstance(GetMenuSourceChangesUseCase, {
        execute: fail
    } as unknown as GetMenuSourceChangesUseCase.Interface);
    container.registerInstance(DetachMenuCopyUseCase, {
        execute: fail
    } as unknown as DetachMenuCopyUseCase.Interface);
    container.register(DetachCopyPresenter);
    container.registerInstance(DeleteMenuUseCase, {
        execute: fail
    } as unknown as DeleteMenuUseCase.Interface);
    container.register(DeleteMenuPresenter);
};
