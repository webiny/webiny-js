import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import type { NavigationCmsEntry } from "~/api/domain/NavigationCmsEntry.js";
import type { CmsNavigationEntriesError } from "~/api/domain/errors.js";

export interface CmsEntriesByIdsRequest {
    model: CmsModel;
    entryIds: string[];
}

export interface IListPublishedCmsEntriesByIdsRepository {
    /** Published, not deleted entries per request, one storage read per model. */
    execute(
        requests: CmsEntriesByIdsRequest[]
    ): Promise<Result<NavigationCmsEntry[], CmsNavigationEntriesError>>;
}

export const ListPublishedCmsEntriesByIdsRepository =
    createAbstraction<IListPublishedCmsEntriesByIdsRepository>(
        "NavigationMenusCms/ListPublishedCmsEntriesByIdsRepository"
    );

export namespace ListPublishedCmsEntriesByIdsRepository {
    export type Interface = IListPublishedCmsEntriesByIdsRepository;
}

export interface IListPublishedCmsEntriesByIdsUseCase {
    /** Internal: no permission check. One request per model. */
    execute(
        requests: CmsEntriesByIdsRequest[]
    ): Promise<Result<NavigationCmsEntry[], CmsNavigationEntriesError>>;
}

export const ListPublishedCmsEntriesByIdsUseCase =
    createAbstraction<IListPublishedCmsEntriesByIdsUseCase>(
        "NavigationMenusCms/ListPublishedCmsEntriesByIdsUseCase"
    );

export namespace ListPublishedCmsEntriesByIdsUseCase {
    export type Interface = IListPublishedCmsEntriesByIdsUseCase;
}
