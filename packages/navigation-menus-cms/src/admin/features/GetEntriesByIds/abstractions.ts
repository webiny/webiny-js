import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsEntryOption } from "~/admin/domain/CmsEntryOption.js";

// Gateway

export interface IGetEntriesByIdsGateway {
    execute(modelId: string, entryIds: string[]): Promise<CmsEntryOption[]>;
}

export const GetEntriesByIdsGateway = createAbstraction<IGetEntriesByIdsGateway>(
    "NavigationMenusCms/GetEntriesByIdsGateway"
);

export namespace GetEntriesByIdsGateway {
    export type Interface = IGetEntriesByIdsGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<CmsEntryOption[]>;
}

// Repository

export interface IGetEntriesByIdsRepositoryErrors {
    domain: DomainError;
}

type RepositoryError = IGetEntriesByIdsRepositoryErrors[keyof IGetEntriesByIdsRepositoryErrors];

export interface IGetEntriesByIdsRepository {
    execute(
        modelId: string,
        entryIds: string[]
    ): Promise<Result<CmsEntryOption[], RepositoryError>>;
}

export const GetEntriesByIdsRepository = createAbstraction<IGetEntriesByIdsRepository>(
    "NavigationMenusCms/GetEntriesByIdsRepository"
);

export namespace GetEntriesByIdsRepository {
    export type Interface = IGetEntriesByIdsRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<CmsEntryOption[], RepositoryError>>;
}

// Use Case

export interface IGetEntriesByIdsErrors {
    domain: DomainError;
}

type UseCaseError = IGetEntriesByIdsErrors[keyof IGetEntriesByIdsErrors];

export interface IGetEntriesByIdsUseCase {
    execute(modelId: string, entryIds: string[]): Promise<Result<CmsEntryOption[], UseCaseError>>;
}

export const GetEntriesByIdsUseCase = createAbstraction<IGetEntriesByIdsUseCase>(
    "NavigationMenusCms/GetEntriesByIdsUseCase"
);

export namespace GetEntriesByIdsUseCase {
    export type Interface = IGetEntriesByIdsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CmsEntryOption[], UseCaseError>>;
}
