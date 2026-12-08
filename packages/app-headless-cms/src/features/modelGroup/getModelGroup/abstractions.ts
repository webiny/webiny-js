import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { ModelGroupDto } from "../listModelGroups/abstractions.js";
import type { GroupNotAuthorizedError } from "~/domain/contentModelGroup/errors.js";
import type { GroupNotFoundError } from "~/domain/contentModelGroup/errors.js";

// Use Case

export interface IGetModelGroupErrors {
    notFound: GroupNotFoundError;
    notAuthorized: GroupNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IGetModelGroupErrors[keyof IGetModelGroupErrors];

export interface IGetModelGroupUseCase {
    execute: (id: string) => Promise<Result<ModelGroupDto, UseCaseError>>;
}

export const GetModelGroupUseCase =
    createAbstraction<IGetModelGroupUseCase>("GetModelGroupUseCase");

export namespace GetModelGroupUseCase {
    export type Interface = IGetModelGroupUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ModelGroupDto, UseCaseError>>;
}

// Repository

export interface IGetModelGroupRepositoryErrors {
    notFound: GroupNotFoundError;
    notAuthorized: GroupNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IGetModelGroupRepositoryErrors[keyof IGetModelGroupRepositoryErrors];

export interface IGetModelGroupRepository {
    execute: (id: string) => Promise<Result<ModelGroupDto, RepositoryError>>;
}

export const GetModelGroupRepository =
    createAbstraction<IGetModelGroupRepository>("GetModelGroupRepository");

export namespace GetModelGroupRepository {
    export type Interface = IGetModelGroupRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<ModelGroupDto, RepositoryError>>;
}

// Gateway

export interface IGetModelGroupGateway {
    /** Resolves `null` when the API returns no group. */
    execute: (id: string) => Promise<ModelGroupDto | null>;
}

export const GetModelGroupGateway =
    createAbstraction<IGetModelGroupGateway>("GetModelGroupGateway");

export namespace GetModelGroupGateway {
    export type Interface = IGetModelGroupGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<ModelGroupDto | null>;
}
