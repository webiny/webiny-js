import { createAbstraction } from "@webiny/feature/api";
import type { CmsModel } from "~/types/index.js";
import type { CmsEntryStorageOperationsDeleteEntriesParams } from "~/types/index.js";

export interface IDeleteMultipleEntriesStorageOperation {
    execute(model: CmsModel, params: CmsEntryStorageOperationsDeleteEntriesParams): Promise<void>;
}

export const DeleteMultipleEntriesStorageOperation =
    createAbstraction<IDeleteMultipleEntriesStorageOperation>(
        "Cms/Entry/DeleteMultipleEntriesStorageOperation"
    );

export namespace DeleteMultipleEntriesStorageOperation {
    export type Interface = IDeleteMultipleEntriesStorageOperation;
}
