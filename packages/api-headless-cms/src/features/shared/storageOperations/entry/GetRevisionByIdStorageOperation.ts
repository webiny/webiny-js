import { createAbstraction } from "@webiny/feature/api";
import type { CmsModel } from "~/types/index.js";
import type { CmsEntry } from "~/types/index.js";
import type { CmsEntryValues } from "~/types/index.js";
import type { CmsEntryStorageOperationsGetRevisionParams } from "~/types/index.js";

export interface IGetRevisionByIdStorageOperation {
    execute<T extends CmsEntryValues = CmsEntryValues>(
        model: CmsModel,
        params: CmsEntryStorageOperationsGetRevisionParams
    ): Promise<CmsEntry<T> | null>;
}

export const GetRevisionByIdStorageOperation = createAbstraction<IGetRevisionByIdStorageOperation>(
    "Cms/Entry/GetRevisionByIdStorageOperation"
);

export namespace GetRevisionByIdStorageOperation {
    export type Interface = IGetRevisionByIdStorageOperation;
}
