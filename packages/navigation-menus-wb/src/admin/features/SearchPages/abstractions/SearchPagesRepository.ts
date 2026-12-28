import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WbPageOption } from "~/admin/domain/WbPageOption.js";

export interface ISearchPagesRepositoryErrors {
    domain: DomainError;
}

type RepositoryError = ISearchPagesRepositoryErrors[keyof ISearchPagesRepositoryErrors];

export interface ISearchPagesRepository {
    execute(
        search: string,
        language: string | null
    ): Promise<Result<WbPageOption[], RepositoryError>>;
}

export const SearchPagesRepository = createAbstraction<ISearchPagesRepository>(
    "NavigationMenusWb/SearchPagesRepository"
);

export namespace SearchPagesRepository {
    export type Interface = ISearchPagesRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<WbPageOption[], RepositoryError>>;
}
