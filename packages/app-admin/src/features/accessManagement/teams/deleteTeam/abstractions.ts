import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CannotDeletePluginTeamsError } from "~/domain/team/errors.js";
import type { CannotDeleteSystemTeamsError } from "~/domain/team/errors.js";
import type { TeamNotAuthorizedError } from "~/domain/team/errors.js";
import type { TeamNotFoundError } from "~/domain/team/errors.js";
import type { TeamStorageError } from "~/domain/team/errors.js";

// Use Case

export interface IDeleteTeamErrors {
    notFound: TeamNotFoundError;
    notAuthorized: TeamNotAuthorizedError;
    cannotDeletePlugin: CannotDeletePluginTeamsError;
    cannotDeleteSystem: CannotDeleteSystemTeamsError;
    storage: TeamStorageError;
    domain: DomainError;
}

type UseCaseError = IDeleteTeamErrors[keyof IDeleteTeamErrors];

export interface IDeleteTeamUseCase {
    execute(id: string): Promise<Result<void, UseCaseError>>;
}

export const DeleteTeamUseCase = createAbstraction<IDeleteTeamUseCase>(
    "AccessManagement/DeleteTeamUseCase"
);

export namespace DeleteTeamUseCase {
    export type Interface = IDeleteTeamUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}

// Repository

export interface IDeleteTeamRepositoryErrors {
    notFound: TeamNotFoundError;
    notAuthorized: TeamNotAuthorizedError;
    cannotDeletePlugin: CannotDeletePluginTeamsError;
    cannotDeleteSystem: CannotDeleteSystemTeamsError;
    storage: TeamStorageError;
    domain: DomainError;
}

type RepositoryError = IDeleteTeamRepositoryErrors[keyof IDeleteTeamRepositoryErrors];

export interface IDeleteTeamRepository {
    execute(id: string): Promise<Result<void, RepositoryError>>;
}

export const DeleteTeamRepository = createAbstraction<IDeleteTeamRepository>(
    "AccessManagement/DeleteTeamRepository"
);

export namespace DeleteTeamRepository {
    export type Interface = IDeleteTeamRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}

// Gateway

export interface IDeleteTeamGateway {
    execute(id: string): Promise<void>;
}

export const DeleteTeamGateway = createAbstraction<IDeleteTeamGateway>(
    "AccessManagement/DeleteTeamGateway"
);

export namespace DeleteTeamGateway {
    export type Interface = IDeleteTeamGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}
