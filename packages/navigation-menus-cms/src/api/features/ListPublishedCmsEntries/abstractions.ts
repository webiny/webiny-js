import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import type { EntryListWhere } from "~/api/domain/EntryListQuery.js";
import type { NavigationCmsEntry } from "~/api/domain/NavigationCmsEntry.js";
import type { CmsNavigationEntriesError } from "~/api/domain/errors.js";

export interface ListPublishedCmsEntriesInput {
    model: CmsModel;
    where?: EntryListWhere;
    sort: string[];
    limit: number;
}

export interface ListPublishedCmsEntriesOutput {
    entries: NavigationCmsEntry[];
    totalCount: number;
}

export interface IListPublishedCmsEntriesRepository {
    /** Published, not deleted entries matching the query, in one storage call. */
    execute(
        input: ListPublishedCmsEntriesInput
    ): Promise<Result<ListPublishedCmsEntriesOutput, CmsNavigationEntriesError>>;
}

export const ListPublishedCmsEntriesRepository =
    createAbstraction<IListPublishedCmsEntriesRepository>(
        "NavigationMenusCms/ListPublishedCmsEntriesRepository"
    );

export namespace ListPublishedCmsEntriesRepository {
    export type Interface = IListPublishedCmsEntriesRepository;
}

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
