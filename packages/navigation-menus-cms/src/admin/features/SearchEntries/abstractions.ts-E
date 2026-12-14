import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsEntryOption } from "~/admin/domain/CmsEntryOption.js";

// Gateway

export interface ISearchEntriesGateway {
    execute(modelId: string, query: string): Promise<CmsEntryOption[]>;
}

export const SearchEntriesGateway = createAbstraction<ISearchEntriesGateway>(
    "NavigationMenusCms/SearchEntriesGateway"
);

export namespace SearchEntriesGateway {
    export type Interface = ISearchEntriesGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<CmsEntryOption[]>;
}

// Repository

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

// Use Case

export interface ISearchEntriesErrors {
    domain: DomainError;
}

type UseCaseError = ISearchEntriesErrors[keyof ISearchEntriesErrors];

export interface ISearchEntriesUseCase {
    execute(modelId: string, query: string): Promise<Result<CmsEntryOption[], UseCaseError>>;
}

export const SearchEntriesUseCase = createAbstraction<ISearchEntriesUseCase>(
    "NavigationMenusCms/SearchEntriesUseCase"
);

export namespace SearchEntriesUseCase {
    export type Interface = ISearchEntriesUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CmsEntryOption[], UseCaseError>>;
}
