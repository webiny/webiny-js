import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WbPageOption } from "~/admin/domain/WbPageOption.js";

// Gateway

export interface ISearchPagesGateway {
    execute(search: string, language: string | null): Promise<WbPageOption[]>;
}

export const SearchPagesGateway = createAbstraction<ISearchPagesGateway>(
    "NavigationMenusWb/SearchPagesGateway"
);

export namespace SearchPagesGateway {
    export type Interface = ISearchPagesGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<WbPageOption[]>;
}

// Repository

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

// Use Case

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
