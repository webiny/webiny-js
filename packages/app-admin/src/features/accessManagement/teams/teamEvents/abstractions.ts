import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { TeamNotAuthorizedError, TeamNotFoundError } from "~/domain/team/errors.js";

export interface IRefreshTeamInCacheRepositoryErrors {
    notFound: TeamNotFoundError;
    notAuthorized: TeamNotAuthorizedError;
    gateway: GatewayError;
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
