import { createAbstraction } from "@webiny/feature/api";
import type { CmsModel } from "~/types/index.js";
import type { CmsEntryStorageOperationsDeleteParams } from "~/types/index.js";

export interface IDeleteEntryStorageOperation {
    execute(model: CmsModel, params: CmsEntryStorageOperationsDeleteParams): Promise<void>;
}

export const DeleteEntryStorageOperation = createAbstraction<IDeleteEntryStorageOperation>(
    "Cms/Entry/DeleteEntryStorageOperation"
);

export namespace DeleteEntryStorageOperation {
    export type Interface = IDeleteEntryStorageOperation;
}
