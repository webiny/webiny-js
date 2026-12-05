import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { FmTagsListWhereInput } from "@webiny/sdk";
import type { FileNotAuthorizedError } from "~/domain/file/errors.js";
import type { FmTag } from "../shared/types.js";

// Gateway — performs the API call via @webiny/sdk.
export interface ListTagsGatewayParams {
    where?: FmTagsListWhereInput;
}

export type ListTagsGatewayResult = FmTag[];

export interface IListTagsGateway {
    execute(params: ListTagsGatewayParams): Promise<ListTagsGatewayResult>;
}

export const ListTagsGateway = createAbstraction<IListTagsGateway>("ListTagsGateway");

export namespace ListTagsGateway {
    export type Interface = IListTagsGateway;
    export type Params = ListTagsGatewayParams;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<ListTagsGatewayResult>;
}

// Repository — manages cached tag list state and delegates I/O to the gateway.
export interface IListTagsRepositoryErrors {
    notAuthorized: FileNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IListTagsRepositoryErrors[keyof IListTagsRepositoryErrors];

export interface IListTagsRepository {
    execute(params: ListTagsGatewayParams): Promise<Result<ListTagsGatewayResult, RepositoryError>>;
    /** The tags of the last successful load. Synchronous: it reads memory. */
    readonly tags: FmTag[];
}

export const ListTagsRepository = createAbstraction<IListTagsRepository>("ListTagsRepository");

export namespace ListTagsRepository {
    export type Interface = IListTagsRepository;
    export type Params = ListTagsGatewayParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<ListTagsGatewayResult, RepositoryError>>;
}

// UseCase — orchestrates a single list-tags operation.
export interface ListTagsUseCaseParams {
    where?: FmTagsListWhereInput;
}

export type ListTagsUseCaseResult = FmTag[];

export interface IListTagsErrors {
    notAuthorized: FileNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListTagsErrors[keyof IListTagsErrors];

export interface IListTagsUseCase {
    execute(params?: ListTagsUseCaseParams): Promise<Result<ListTagsUseCaseResult, UseCaseError>>;
}

export const ListTagsUseCase = createAbstraction<IListTagsUseCase>("ListTagsUseCase");

export namespace ListTagsUseCase {
    export type Interface = IListTagsUseCase;
    export type Params = ListTagsUseCaseParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ListTagsUseCaseResult, UseCaseError>>;
}
