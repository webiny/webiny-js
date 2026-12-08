import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { ModelGroupDto } from "../listModelGroups/abstractions.js";
import type { GroupNotAuthorizedError } from "~/domain/contentModelGroup/errors.js";
import type { GroupSlugTakenError } from "~/domain/contentModelGroup/errors.js";
import type { GroupValidationError } from "~/domain/contentModelGroup/errors.js";

export interface CreateModelGroupParams {
    name: string;
    slug: string;
    description?: string;
    icon: string;
}

// Use Case

export interface ICreateModelGroupErrors {
    validation: GroupValidationError;
    slugTaken: GroupSlugTakenError;
    notAuthorized: GroupNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = ICreateModelGroupErrors[keyof ICreateModelGroupErrors];

export interface ICreateModelGroupUseCase {
    execute: (params: CreateModelGroupParams) => Promise<Result<ModelGroupDto, UseCaseError>>;
}

export const CreateModelGroupUseCase =
    createAbstraction<ICreateModelGroupUseCase>("CreateModelGroupUseCase");

export namespace CreateModelGroupUseCase {
    export type Interface = ICreateModelGroupUseCase;
    export type Params = CreateModelGroupParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ModelGroupDto, UseCaseError>>;
}

// Repository

export interface ICreateModelGroupRepositoryErrors {
    validation: GroupValidationError;
    slugTaken: GroupSlugTakenError;
    notAuthorized: GroupNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = ICreateModelGroupRepositoryErrors[keyof ICreateModelGroupRepositoryErrors];

export interface ICreateModelGroupRepository {
    execute: (params: CreateModelGroupParams) => Promise<Result<ModelGroupDto, RepositoryError>>;
}

export const CreateModelGroupRepository = createAbstraction<ICreateModelGroupRepository>(
    "CreateModelGroupRepository"
);

export namespace CreateModelGroupRepository {
    export type Interface = ICreateModelGroupRepository;
    export type Params = CreateModelGroupParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<ModelGroupDto, RepositoryError>>;
}

// Gateway

export interface ICreateModelGroupGateway {
    execute: (data: CreateModelGroupParams) => Promise<ModelGroupDto>;
}

export const CreateModelGroupGateway =
    createAbstraction<ICreateModelGroupGateway>("CreateModelGroupGateway");

export namespace CreateModelGroupGateway {
    export type Interface = ICreateModelGroupGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<ModelGroupDto>;
}
