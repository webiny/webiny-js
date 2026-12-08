import type { CmsContext } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntryValues } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { CmsStorageEntry } from "@webiny/api-headless-cms/types/index.js";

export { CmsContext };

export enum ENTITIES {
    GROUPS = "CmsGroups",
    MODELS = "CmsModels",
    ENTRIES = "CmsEntries",
    ENTRIES_ES = "CmsEntriesElasticsearch"
}

export interface DataLoadersHandlerInterfaceClearAllParams {
    tenant: string;
}

export interface DataLoadersHandlerDataLoaderParams {
    model: Pick<CmsModel, "tenant" | "modelId">;
    ids: readonly string[];
}

export interface IDataLoadersHandler {
    getAllEntryRevisions<T extends CmsEntryValues = CmsEntryValues>(
        params: DataLoadersHandlerDataLoaderParams
    ): Promise<CmsStorageEntry<T>[]>;
    getRevisionById<T extends CmsEntryValues = CmsEntryValues>(
        params: DataLoadersHandlerDataLoaderParams
    ): Promise<CmsStorageEntry<T>[]>;
    getPublishedRevisionByEntryId<T extends CmsEntryValues = CmsEntryValues>(
        params: DataLoadersHandlerDataLoaderParams
    ): Promise<CmsStorageEntry<T>[]>;
    getLatestRevisionByEntryId<T extends CmsEntryValues = CmsEntryValues>(
        params: DataLoadersHandlerDataLoaderParams
    ): Promise<CmsStorageEntry<T>[]>;
    clearAll: (params?: DataLoadersHandlerInterfaceClearAllParams) => void;
}
