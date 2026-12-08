import { createAbstraction } from "@webiny/feature/admin";
import type { IListViewModel } from "~/presentation/listPresenter/abstractions.js";
import type { IListActions } from "~/presentation/listPresenter/abstractions.js";
import type { TrashBinItem } from "~/features/trashBin/abstractions.js";

export type {
    TrashBinItem,
    TrashBinIdentity,
    TrashBinLocation
} from "~/features/trashBin/abstractions.js";

// ---------------------------------------------------------------------------
// Presenter abstraction
// ---------------------------------------------------------------------------

export interface ITrashBinPresenterConfig {
    nameColumnId: string;
    initialSort?: { field: string; direction: "ASC" | "DESC" };
    /** Tell the admin assistant whose trash this is. The rows are added by the list. */
    assistant?: ITrashBinAssistantConfig;
}

export interface ITrashBinAssistantConfig {
    /** What the trash holds, in one sentence: `Deleted pages in Website Builder`. */
    view: string;
    /** Ids only the caller knows, such as the model. */
    details?: Record<string, unknown>;
}

export interface ITrashBinViewModel {
    list: IListViewModel<TrashBinItem>;
    nameColumnId: string;
}

export interface ITrashBinActions extends IListActions {
    /** Rejects with the use case's error when the restore fails. */
    restoreItem(id: string): Promise<void>;
    /*
     * Resolves false when the delete was not carried out (the item stays listed). Rejects with
     * the use case's error when the delete fails.
     */
    deleteItem(id: string): Promise<boolean>;
    bulkRestore(params?: { where?: Record<string, unknown>; search?: string }): Promise<void>;
    bulkDelete(params?: { where?: Record<string, unknown>; search?: string }): Promise<void>;
}

export interface ITrashBinPresenter {
    vm: ITrashBinViewModel;
    actions: ITrashBinActions;
    init(config: ITrashBinPresenterConfig): void;
    dispose(): void;
}

export const TrashBinPresenter = createAbstraction<ITrashBinPresenter>("TrashBinPresenter");

export namespace TrashBinPresenter {
    export type Interface = ITrashBinPresenter;
    export type ViewModel = ITrashBinViewModel;
    export type Actions = ITrashBinActions;
    export type Config = ITrashBinPresenterConfig;
    export type AssistantConfig = ITrashBinAssistantConfig;
}
