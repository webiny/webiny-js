import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { ModelGroupDto } from "../listModelGroups/abstractions.js";
import type { GroupCannotUpdateCodeDefinedError } from "~/domain/contentModelGroup/errors.js";
import type { GroupNotAuthorizedError } from "~/domain/contentModelGroup/errors.js";
import type { GroupNotFoundError } from "~/domain/contentModelGroup/errors.js";
import type { GroupSlugTakenError } from "~/domain/contentModelGroup/errors.js";
import type { GroupValidationError } from "~/domain/contentModelGroup/errors.js";

export interface UpdateModelGroupParams {
    id: string;
    name: string;
    slug: string;
    description?: string;
    icon: string;
}

// Use Case

export interface IUpdateModelGroupErrors {
    notFound: GroupNotFoundError;
    validation: GroupValidationError;
    slugTaken: GroupSlugTakenError;
    cannotUpdateCodeDefined: GroupCannotUpdateCodeDefinedError;
    notAuthorized: GroupNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IUpdateModelGroupErrors[keyof IUpdateModelGroupErrors];

export interface IUpdateModelGroupUseCase {
    execute: (params: UpdateModelGroupParams) => Promise<Result<ModelGroupDto, UseCaseError>>;
}

export const UpdateModelGroupUseCase =
    createAbstraction<IUpdateModelGroupUseCase>("UpdateModelGroupUseCase");

export namespace UpdateModelGroupUseCase {
    export type Interface = IUpdateModelGroupUseCase;
    export type Params = UpdateModelGroupParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ModelGroupDto, UseCaseError>>;
}

// Repository

export interface IUpdateModelGroupRepositoryErrors {
    notFound: GroupNotFoundError;
    validation: GroupValidationError;
    slugTaken: GroupSlugTakenError;
    cannotUpdateCodeDefined: GroupCannotUpdateCodeDefinedError;
    notAuthorized: GroupNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IUpdateModelGroupRepositoryErrors[keyof IUpdateModelGroupRepositoryErrors];

export interface IUpdateModelGroupRepository {
    execute: (params: UpdateModelGroupParams) => Promise<Result<ModelGroupDto, RepositoryError>>;
}

export const UpdateModelGroupRepository = createAbstraction<IUpdateModelGroupRepository>(
    "UpdateModelGroupRepository"
);

export namespace UpdateModelGroupRepository {
    export type Interface = IUpdateModelGroupRepository;
    export type Params = UpdateModelGroupParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<ModelGroupDto, RepositoryError>>;
}

// Gateway

export interface IUpdateModelGroupGateway {
    execute: (id: string, data: Omit<UpdateModelGroupParams, "id">) => Promise<ModelGroupDto>;
}

export const UpdateModelGroupGateway =
    createAbstraction<IUpdateModelGroupGateway>("UpdateModelGroupGateway");

export namespace UpdateModelGroupGateway {
    export type Interface = IUpdateModelGroupGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<ModelGroupDto>;
}
