import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { TeamNotAuthorizedError } from "~/domain/team/errors.js";
import type { TeamNotFoundError } from "~/domain/team/errors.js";

export interface IRefreshTeamInCacheRepositoryErrors {
    notFound: TeamNotFoundError;
    notAuthorized: TeamNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError =
    IRefreshTeamInCacheRepositoryErrors[keyof IRefreshTeamInCacheRepositoryErrors];

export interface IRefreshTeamInCacheRepository {
    execute(id: string): Promise<Result<void, RepositoryError>>;
}

/** Reads a team back by id and puts it into the teams list, replacing the copy the list has. */
export const RefreshTeamInCacheRepository = createAbstraction<IRefreshTeamInCacheRepository>(
    "AccessManagement/RefreshTeamInCacheRepository"
);

export namespace RefreshTeamInCacheRepository {
    export type Interface = IRefreshTeamInCacheRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}
