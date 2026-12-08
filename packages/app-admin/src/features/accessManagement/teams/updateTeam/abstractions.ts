import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CannotUpdatePluginTeamsError } from "~/domain/team/errors.js";
import type { CannotUpdateSystemTeamsError } from "~/domain/team/errors.js";
import type { TeamNotAuthorizedError } from "~/domain/team/errors.js";
import type { TeamNotFoundError } from "~/domain/team/errors.js";
import type { TeamStorageError } from "~/domain/team/errors.js";
import type { TeamValidationError } from "~/domain/team/errors.js";
import type { Team } from "../../types.js";

export interface IUpdateTeamData {
    name: string;
    description?: string;
    roles: string[];
}

// Use Case

export interface IUpdateTeamErrors {
    notFound: TeamNotFoundError;
    validation: TeamValidationError;
    notAuthorized: TeamNotAuthorizedError;
    cannotUpdatePlugin: CannotUpdatePluginTeamsError;
    cannotUpdateSystem: CannotUpdateSystemTeamsError;
    storage: TeamStorageError;
    domain: DomainError;
}

type UseCaseError = IUpdateTeamErrors[keyof IUpdateTeamErrors];

export interface IUpdateTeamUseCase {
    execute(id: string, data: IUpdateTeamData): Promise<Result<Team, UseCaseError>>;
}

export const UpdateTeamUseCase = createAbstraction<IUpdateTeamUseCase>(
    "AccessManagement/UpdateTeamUseCase"
);

export namespace UpdateTeamUseCase {
    export type Interface = IUpdateTeamUseCase;
    export type Params = IUpdateTeamData;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Team, UseCaseError>>;
}

// Repository

export interface IUpdateTeamRepositoryErrors {
    notFound: TeamNotFoundError;
    validation: TeamValidationError;
    notAuthorized: TeamNotAuthorizedError;
    cannotUpdatePlugin: CannotUpdatePluginTeamsError;
    cannotUpdateSystem: CannotUpdateSystemTeamsError;
    storage: TeamStorageError;
    domain: DomainError;
}

type RepositoryError = IUpdateTeamRepositoryErrors[keyof IUpdateTeamRepositoryErrors];

export interface IUpdateTeamRepository {
    execute(id: string, data: IUpdateTeamData): Promise<Result<Team, RepositoryError>>;
}

export const UpdateTeamRepository = createAbstraction<IUpdateTeamRepository>(
    "AccessManagement/UpdateTeamRepository"
);

export namespace UpdateTeamRepository {
    export type Interface = IUpdateTeamRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<Team, RepositoryError>>;
}

// Gateway

export interface IUpdateTeamGateway {
    execute(id: string, data: IUpdateTeamData): Promise<Team>;
}

export const UpdateTeamGateway = createAbstraction<IUpdateTeamGateway>(
    "AccessManagement/UpdateTeamGateway"
);

export namespace UpdateTeamGateway {
    export type Interface = IUpdateTeamGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<Team>;
}
