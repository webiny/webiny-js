import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import type { GetPublishedEntriesByIdsUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetPublishedEntriesByIds/index.js";
import type { NavigationCmsEntry } from "~/api/domain/NavigationCmsEntry.js";
import type { CmsNavigationEntriesError } from "~/api/domain/errors.js";

export interface GetPreviewCmsEntryParams {
    model: CmsModel;
    /** A chosen entry; without it the latest published entry of the model. */
    entryId?: string;
}

type GetPreviewCmsEntryError = CmsNavigationEntriesError | GetPublishedEntriesByIdsUseCase.Error;

export interface IGetPreviewCmsEntryRepository {
    /** Reads with the caller's permissions. */
    execute(
        params: GetPreviewCmsEntryParams
    ): Promise<Result<NavigationCmsEntry | null, GetPreviewCmsEntryError>>;
}

export const GetPreviewCmsEntryRepository = createAbstraction<IGetPreviewCmsEntryRepository>(
    "NavigationMenusCms/GetPreviewCmsEntryRepository"
);

export namespace GetPreviewCmsEntryRepository {
    export type Interface = IGetPreviewCmsEntryRepository;
}

export interface IGetPreviewCmsEntryUseCase {
    /** The entry a URL template preview renders, read with the caller's permissions. */
    execute(
        params: GetPreviewCmsEntryParams
    ): Promise<Result<NavigationCmsEntry | null, GetPreviewCmsEntryError>>;
}

export const GetPreviewCmsEntryUseCase = createAbstraction<IGetPreviewCmsEntryUseCase>(
    "NavigationMenusCms/GetPreviewCmsEntryUseCase"
);

export namespace GetPreviewCmsEntryUseCase {
    export type Interface = IGetPreviewCmsEntryUseCase;
    export type Error = GetPreviewCmsEntryError;
}
