import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { TeamExistsError } from "~/domain/team/errors.js";
import type { TeamNotAuthorizedError } from "~/domain/team/errors.js";
import type { TeamStorageError } from "~/domain/team/errors.js";
import type { TeamValidationError } from "~/domain/team/errors.js";
import type { Team } from "../../types.js";

export interface ICreateTeamData {
    name: string;
    slug: string;
    description?: string;
    roles: string[];
}

// Use Case

export interface ICreateTeamErrors {
    validation: TeamValidationError;
    exists: TeamExistsError;
    notAuthorized: TeamNotAuthorizedError;
    storage: TeamStorageError;
    domain: DomainError;
}

type UseCaseError = ICreateTeamErrors[keyof ICreateTeamErrors];

export interface ICreateTeamUseCase {
    execute(data: ICreateTeamData): Promise<Result<Team, UseCaseError>>;
}

export const CreateTeamUseCase = createAbstraction<ICreateTeamUseCase>(
    "AccessManagement/CreateTeamUseCase"
);

export namespace CreateTeamUseCase {
    export type Interface = ICreateTeamUseCase;
    export type Params = ICreateTeamData;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Team, UseCaseError>>;
}

// Repository

export interface ICreateTeamRepositoryErrors {
    validation: TeamValidationError;
    exists: TeamExistsError;
    notAuthorized: TeamNotAuthorizedError;
    storage: TeamStorageError;
    domain: DomainError;
}

type RepositoryError = ICreateTeamRepositoryErrors[keyof ICreateTeamRepositoryErrors];

export interface ICreateTeamRepository {
    execute(data: ICreateTeamData): Promise<Result<Team, RepositoryError>>;
}

export const CreateTeamRepository = createAbstraction<ICreateTeamRepository>(
    "AccessManagement/CreateTeamRepository"
);

export namespace CreateTeamRepository {
    export type Interface = ICreateTeamRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<Team, RepositoryError>>;
}

// Gateway

export interface ICreateTeamGateway {
    execute(data: ICreateTeamData): Promise<Team>;
}

export const CreateTeamGateway = createAbstraction<ICreateTeamGateway>(
    "AccessManagement/CreateTeamGateway"
);

export namespace CreateTeamGateway {
    export type Interface = ICreateTeamGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<Team>;
}
