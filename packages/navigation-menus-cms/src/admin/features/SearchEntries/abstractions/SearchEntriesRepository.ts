import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { CmsEntryOption } from "~/admin/domain/CmsEntryOption.js";

export interface ISearchEntriesRepositoryErrors {
    domain: DomainError;
}

type RepositoryError = ISearchEntriesRepositoryErrors[keyof ISearchEntriesRepositoryErrors];

export interface ISearchEntriesRepository {
    execute(modelId: string, query: string): Promise<Result<CmsEntryOption[], RepositoryError>>;
}

export const SearchEntriesRepository = createAbstraction<ISearchEntriesRepository>(
    "NavigationMenusCms/SearchEntriesRepository"
);

export namespace SearchEntriesRepository {
    export type Interface = ISearchEntriesRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<CmsEntryOption[], RepositoryError>>;
}
