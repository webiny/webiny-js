import type { Container } from "@webiny/di";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { GetLatestSingletonEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetLatestSingletonEntry/index.js";
import { PublishEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/PublishEntry/index.js";

interface CreateEntryParams {
    model: CmsModel;
    values: Record<string, unknown>;
    publish?: boolean;
    folderId?: string;
}

/** Creates an entry through the CMS use cases and optionally publishes it. */
export const createEntry = async (container: Container, params: CreateEntryParams) => {
    const { model, values, publish = false, folderId } = params;

    const created = await container.resolve(CreateEntryUseCase).execute(model, {
        values,
        ...(folderId ? { wbyAco_location: { folderId } } : {})
    });
    if (created.isFail()) {
        throw created.error;
    }
    if (!publish) {
        return created.value;
    }

    const published = await container.resolve(PublishEntryUseCase).execute(model, created.value.id);
    if (published.isFail()) {
        throw published.error;
    }
    return published.value;
};

/** Creates the singleton entry of a `singleEntry` model and publishes it. */
export const publishSingletonEntry = async (container: Container, model: CmsModel) => {
    const latest = await container.resolve(GetLatestSingletonEntryUseCase).execute(model);
    if (latest.isFail()) {
        throw latest.error;
    }

    const published = await container.resolve(PublishEntryUseCase).execute(model, latest.value.id);
    if (published.isFail()) {
        throw published.error;
    }
    return published.value;
};
