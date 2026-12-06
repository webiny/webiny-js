import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { GroupNotAuthorizedError } from "~/domain/contentModelGroup/errors.js";

export interface ModelGroupDto {
    id: string;
    name: string;
    slug: string;
    description: string;
    icon: string;
    createdOn: string;
    plugin: boolean;
    createdBy: {
        id: string;
        displayName: string;
        type: string;
    };
    contentModels: { modelId: string; name: string; icon: string }[];
}

// Use Case

export interface IListModelGroupsErrors {
    notAuthorized: GroupNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListModelGroupsErrors[keyof IListModelGroupsErrors];

export interface IListModelGroupsUseCase {
    execute: () => Promise<Result<ModelGroupDto[], UseCaseError>>;
}

export const ListModelGroupsUseCase =
    createAbstraction<IListModelGroupsUseCase>("ListModelGroupsUseCase");

export namespace ListModelGroupsUseCase {
    export type Interface = IListModelGroupsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ModelGroupDto[], UseCaseError>>;
}

// Repository

export interface IListModelGroupsRepositoryErrors {
    notAuthorized: GroupNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IListModelGroupsRepositoryErrors[keyof IListModelGroupsRepositoryErrors];

export interface IListModelGroupsRepository {
    execute: () => Promise<Result<ModelGroupDto[], RepositoryError>>;
}

export const ListModelGroupsRepository = createAbstraction<IListModelGroupsRepository>(
    "ListModelGroupsRepository"
);

export namespace ListModelGroupsRepository {
    export type Interface = IListModelGroupsRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<ModelGroupDto[], RepositoryError>>;
}

// Gateway

export interface IListModelGroupsGateway {
    execute: () => Promise<ModelGroupDto[]>;
}

export const ListModelGroupsGateway =
    createAbstraction<IListModelGroupsGateway>("ListModelGroupsGateway");

export namespace ListModelGroupsGateway {
    export type Interface = IListModelGroupsGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<ModelGroupDto[]>;
}
