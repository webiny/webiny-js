import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { TeamNotAuthorizedError } from "~/domain/team/errors.js";
import type { TeamNotFoundError } from "~/domain/team/errors.js";
import type { Team } from "../../types.js";

// Use Case

export interface IGetTeamErrors {
    notFound: TeamNotFoundError;
    notAuthorized: TeamNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IGetTeamErrors[keyof IGetTeamErrors];

export interface IGetTeamUseCase {
    execute(id: string): Promise<Result<Team, UseCaseError>>;
}

export const GetTeamUseCase = createAbstraction<IGetTeamUseCase>("AccessManagement/GetTeamUseCase");

export namespace GetTeamUseCase {
    export type Interface = IGetTeamUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Team, UseCaseError>>;
}

// Repository

export interface IGetTeamRepositoryErrors {
    notFound: TeamNotFoundError;
    notAuthorized: TeamNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IGetTeamRepositoryErrors[keyof IGetTeamRepositoryErrors];

export interface IGetTeamRepository {
    execute(id: string): Promise<Result<Team, RepositoryError>>;
}

export const GetTeamRepository = createAbstraction<IGetTeamRepository>(
    "AccessManagement/GetTeamRepository"
);

export namespace GetTeamRepository {
    export type Interface = IGetTeamRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<Team, RepositoryError>>;
}

// Gateway

export interface IGetTeamGateway {
    /** Resolves to `null` when the API returns no team and no error. */
    execute(id: string): Promise<Team | null>;
}

export const GetTeamGateway = createAbstraction<IGetTeamGateway>("AccessManagement/GetTeamGateway");

export namespace GetTeamGateway {
    export type Interface = IGetTeamGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<Team | null>;
}
