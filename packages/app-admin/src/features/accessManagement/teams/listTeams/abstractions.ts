import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { IListCache } from "~/features/listCache/index.js";
import type { TeamNotAuthorizedError } from "~/domain/team/errors.js";
import type { Team } from "../../types.js";

export const TeamsListCache = createAbstraction<IListCache<Team>>(
    "AccessManagement/TeamsListCache"
);

export namespace TeamsListCache {
    export type Interface = IListCache<Team>;
}

export interface IListTeamsGatewayResult {
    data: Team[];
}

// Use Case

export interface IListTeamsErrors {
    notAuthorized: TeamNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListTeamsErrors[keyof IListTeamsErrors];

export interface IListTeamsUseCase {
    execute(): Promise<Result<IListTeamsGatewayResult, UseCaseError>>;
}

export const ListTeamsUseCase = createAbstraction<IListTeamsUseCase>(
    "AccessManagement/ListTeamsUseCase"
);

export namespace ListTeamsUseCase {
    export type Interface = IListTeamsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<IListTeamsGatewayResult, UseCaseError>>;
}

// Repository

export interface IListTeamsRepositoryErrors {
    notAuthorized: TeamNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IListTeamsRepositoryErrors[keyof IListTeamsRepositoryErrors];

export interface IListTeamsRepository {
    execute(): Promise<Result<IListTeamsGatewayResult, RepositoryError>>;
}

export const ListTeamsRepository = createAbstraction<IListTeamsRepository>(
    "AccessManagement/ListTeamsRepository"
);

export namespace ListTeamsRepository {
    export type Interface = IListTeamsRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<IListTeamsGatewayResult, RepositoryError>>;
}

// Gateway

export interface IListTeamsGateway {
    execute(): Promise<IListTeamsGatewayResult>;
}

export const ListTeamsGateway = createAbstraction<IListTeamsGateway>(
    "AccessManagement/ListTeamsGateway"
);

export namespace ListTeamsGateway {
    export type Interface = IListTeamsGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<IListTeamsGatewayResult>;
}
