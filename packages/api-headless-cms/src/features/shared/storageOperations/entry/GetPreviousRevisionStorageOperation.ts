import { createAbstraction } from "@webiny/feature/api";
import type { CmsModel } from "~/types/index.js";
import type { CmsEntry } from "~/types/index.js";
import type { CmsEntryValues } from "~/types/index.js";
import type { CmsEntryStorageOperationsGetPreviousRevisionParams } from "~/types/index.js";

export interface IGetPreviousRevisionStorageOperation {
    execute<T extends CmsEntryValues = CmsEntryValues>(
        model: CmsModel,
        params: CmsEntryStorageOperationsGetPreviousRevisionParams
    ): Promise<CmsEntry<T> | null>;
}

export const GetPreviousRevisionStorageOperation =
    createAbstraction<IGetPreviousRevisionStorageOperation>(
        "Cms/Entry/GetPreviousRevisionStorageOperation"
    );

export namespace GetPreviousRevisionStorageOperation {
    export type Interface = IGetPreviousRevisionStorageOperation;
}
