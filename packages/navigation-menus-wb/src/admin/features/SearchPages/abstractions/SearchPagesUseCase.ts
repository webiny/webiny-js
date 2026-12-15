import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WbPageOption } from "~/admin/domain/WbPageOption.js";

export interface ISearchPagesErrors {
    domain: DomainError;
}

type UseCaseError = ISearchPagesErrors[keyof ISearchPagesErrors];

export interface ISearchPagesUseCase {
    execute(search: string, language: string | null): Promise<Result<WbPageOption[], UseCaseError>>;
}

export const SearchPagesUseCase = createAbstraction<ISearchPagesUseCase>(
    "NavigationMenusWb/SearchPagesUseCase"
);

export namespace SearchPagesUseCase {
    export type Interface = ISearchPagesUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<WbPageOption[], UseCaseError>>;
}
