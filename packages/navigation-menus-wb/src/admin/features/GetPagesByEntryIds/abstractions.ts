import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WbPageOption } from "~/admin/domain/WbPageOption.js";

// Gateway

export interface IGetPagesByEntryIdsGateway {
    execute(entryIds: string[], language: string | null): Promise<WbPageOption[]>;
}

export const GetPagesByEntryIdsGateway = createAbstraction<IGetPagesByEntryIdsGateway>(
    "NavigationMenusWb/GetPagesByEntryIdsGateway"
);

export namespace GetPagesByEntryIdsGateway {
    export type Interface = IGetPagesByEntryIdsGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<WbPageOption[]>;
}

// Repository

export interface IGetPagesByEntryIdsRepositoryErrors {
    domain: DomainError;
}

type RepositoryError =
    IGetPagesByEntryIdsRepositoryErrors[keyof IGetPagesByEntryIdsRepositoryErrors];

export interface IGetPagesByEntryIdsRepository {
    execute(
        entryIds: string[],
        language: string | null
    ): Promise<Result<WbPageOption[], RepositoryError>>;
}

export const GetPagesByEntryIdsRepository = createAbstraction<IGetPagesByEntryIdsRepository>(
    "NavigationMenusWb/GetPagesByEntryIdsRepository"
);

export namespace GetPagesByEntryIdsRepository {
    export type Interface = IGetPagesByEntryIdsRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<WbPageOption[], RepositoryError>>;
}

// Use Case

export interface IGetPagesByEntryIdsErrors {
    domain: DomainError;
}

type UseCaseError = IGetPagesByEntryIdsErrors[keyof IGetPagesByEntryIdsErrors];

export interface IGetPagesByEntryIdsUseCase {
    execute(
        entryIds: string[],
        language: string | null
    ): Promise<Result<WbPageOption[], UseCaseError>>;
}

export const GetPagesByEntryIdsUseCase = createAbstraction<IGetPagesByEntryIdsUseCase>(
    "NavigationMenusWb/GetPagesByEntryIdsUseCase"
);

export namespace GetPagesByEntryIdsUseCase {
    export type Interface = IGetPagesByEntryIdsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<WbPageOption[], UseCaseError>>;
}
