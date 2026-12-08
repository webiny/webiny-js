import type { WebinyConfig } from "./types.js";
import type { CmsEntryValues } from "./methods/cms/cmsTypes.js";
import type { CmsEntryData } from "./methods/cms/cmsTypes.js";
import type { GetEntryParams } from "./methods/cms/getEntry.js";
import type { ListEntriesParams } from "./methods/cms/listEntries.js";
import type { ListEntriesResult } from "./methods/cms/listEntries.js";
import type { CreateEntryParams } from "./methods/cms/createEntry.js";
import type { CreateCmsEntryData } from "./methods/cms/createEntry.js";
import type { UpdateEntryRevisionParams } from "./methods/cms/updateEntryRevision.js";
import type { UpdateCmsEntryData } from "./methods/cms/updateEntryRevision.js";
import type { DeleteEntryRevisionParams } from "./methods/cms/deleteEntryRevision.js";
import type { PublishEntryRevisionParams } from "./methods/cms/publishEntryRevision.js";
import type { UnpublishEntryRevisionParams } from "./methods/cms/unpublishEntryRevision.js";
import type { GetModelParams } from "./methods/cms/getModel.js";
import type { CmsModelData } from "./methods/cms/getModel.js";
import type { HttpError } from "./errors.js";
import type { ApiError } from "./errors.js";
import type { NetworkError } from "./errors.js";
import type { ValidationError } from "./errors.js";
import type { Result } from "./Result.js";
import { getEntry as getEntryFn } from "./methods/cms/getEntry.js";
import { listEntries as listEntriesFn } from "./methods/cms/listEntries.js";
import { createEntry as createEntryFn } from "./methods/cms/createEntry.js";
import { updateEntryRevision as updateEntryRevisionFn } from "./methods/cms/updateEntryRevision.js";
import { deleteEntryRevision as deleteEntryRevisionFn } from "./methods/cms/deleteEntryRevision.js";
import { publishEntryRevision as publishEntryRevisionFn } from "./methods/cms/publishEntryRevision.js";
import { unpublishEntryRevision as unpublishEntryRevisionFn } from "./methods/cms/unpublishEntryRevision.js";
import { getModel as getModelFn } from "./methods/cms/getModel.js";

export class CmsSdk {
    private config: WebinyConfig;
    private fetchFn: typeof fetch;

    constructor(config: WebinyConfig) {
        this.config = config;
        this.fetchFn = config.fetch || fetch;
    }

    async getModel(
        params: GetModelParams
    ): Promise<Result<CmsModelData, HttpError | ApiError | NetworkError | ValidationError>> {
        return getModelFn(this.config, this.fetchFn, params);
    }

    async getEntry<TValues extends CmsEntryValues = CmsEntryValues>(
        params: GetEntryParams
    ): Promise<
        Result<CmsEntryData<TValues>, HttpError | ApiError | NetworkError | ValidationError>
    > {
        return getEntryFn<TValues>(this.config, this.fetchFn, params);
    }

    async listEntries<TValues extends CmsEntryValues = CmsEntryValues>(
        params: ListEntriesParams
    ): Promise<
        Result<ListEntriesResult<TValues>, HttpError | ApiError | NetworkError | ValidationError>
    > {
        return listEntriesFn<TValues>(this.config, this.fetchFn, params);
    }

    async createEntry<TValues extends CmsEntryValues = CmsEntryValues>(
        params: CreateEntryParams<TValues>
    ): Promise<
        Result<CreateCmsEntryData<TValues>, HttpError | ApiError | NetworkError | ValidationError>
    > {
        return createEntryFn<TValues>(this.config, this.fetchFn, params);
    }

    async updateEntryRevision<TValues extends CmsEntryValues = CmsEntryValues>(
        params: UpdateEntryRevisionParams<TValues>
    ): Promise<
        Result<UpdateCmsEntryData<TValues>, HttpError | ApiError | NetworkError | ValidationError>
    > {
        return updateEntryRevisionFn<TValues>(this.config, this.fetchFn, params);
    }

    async deleteEntryRevision(
        params: DeleteEntryRevisionParams
    ): Promise<Result<boolean, HttpError | ApiError | NetworkError | ValidationError>> {
        return deleteEntryRevisionFn(this.config, this.fetchFn, params);
    }

    async publishEntryRevision<TValues extends CmsEntryValues = CmsEntryValues>(
        params: PublishEntryRevisionParams
    ): Promise<
        Result<CmsEntryData<TValues>, HttpError | ApiError | NetworkError | ValidationError>
    > {
        return publishEntryRevisionFn<TValues>(this.config, this.fetchFn, params);
    }

    async unpublishEntryRevision<TValues extends CmsEntryValues = CmsEntryValues>(
        params: UnpublishEntryRevisionParams
    ): Promise<
        Result<CmsEntryData<TValues>, HttpError | ApiError | NetworkError | ValidationError>
    > {
        return unpublishEntryRevisionFn<TValues>(this.config, this.fetchFn, params);
    }
}
