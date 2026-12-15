import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationCmsEntry } from "~/api/domain/NavigationCmsEntry.js";
import type { CmsNavigationEntriesError } from "~/api/domain/errors.js";
import type { CmsEntriesByIdsRequest } from "./ListPublishedCmsEntriesByIdsRepository.js";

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
