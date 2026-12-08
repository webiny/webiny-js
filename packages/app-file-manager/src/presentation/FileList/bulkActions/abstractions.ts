import { createAbstraction } from "@webiny/feature/admin";
import type { BulkActionViewModel } from "@webiny/app-admin/components/BulkActions/BulkActionState.js";
import type { FmFile } from "~/features/shared/types.js";

export type { BulkActionViewModel };

export interface IBulkDeleteFilesPresenter {
    vm: BulkActionViewModel;
    execute(files: FmFile[]): Promise<void>;
}

export const BulkDeleteFilesPresenter = createAbstraction<IBulkDeleteFilesPresenter>(
    "FileManager/BulkDeleteFilesPresenter"
);

export namespace BulkDeleteFilesPresenter {
    export type Interface = IBulkDeleteFilesPresenter;
}

export interface IBulkMoveFilesPresenter {
    vm: BulkActionViewModel;
    execute(files: FmFile[], folderId: string): Promise<void>;
}

export const BulkMoveFilesPresenter = createAbstraction<IBulkMoveFilesPresenter>(
    "FileManager/BulkMoveFilesPresenter"
);

export namespace BulkMoveFilesPresenter {
    export type Interface = IBulkMoveFilesPresenter;
}
