import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { CmsNavigationEntriesError } from "~/api/domain/errors.js";
import type { ListPublishedCmsEntriesInput } from "./ListPublishedCmsEntriesRepository.js";
import type { ListPublishedCmsEntriesOutput } from "./ListPublishedCmsEntriesRepository.js";

export interface IListPublishedCmsEntriesUseCase {
    /** Internal: no permission check and no query check, callers check the query. */
    execute(
        input: ListPublishedCmsEntriesInput
    ): Promise<Result<ListPublishedCmsEntriesOutput, CmsNavigationEntriesError>>;
}

export const ListPublishedCmsEntriesUseCase = createAbstraction<IListPublishedCmsEntriesUseCase>(
    "NavigationMenusCms/ListPublishedCmsEntriesUseCase"
);

export namespace ListPublishedCmsEntriesUseCase {
    export type Interface = IListPublishedCmsEntriesUseCase;
}
