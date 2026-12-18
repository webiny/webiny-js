import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { OAuthClient } from "~/api/domain/OAuthClient.js";

export interface IApproveClientRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError = IApproveClientRepositoryErrors[keyof IApproveClientRepositoryErrors];

/**
 * Reads and writes the registered clients of the tenant scope it is resolved from.
 * `ApproveClientUseCase` resolves it from root's, where every OAuth record lives.
 */
export interface IApproveClientRepository {
    execute(client: OAuthClient): Promise<Result<void, RepositoryError>>;
}

export const ApproveClientRepository = createAbstraction<IApproveClientRepository>(
    "OAuth/ApproveClientRepository"
);

export namespace ApproveClientRepository {
    export type Interface = IApproveClientRepository;
    export type Error = RepositoryError;
}

export interface IApproveClientUseCaseErrors {
    persistence: OAuthPersistenceError;
}

type UseCaseError = IApproveClientUseCaseErrors[keyof IApproveClientUseCaseErrors];

/**
 * A user approved the client: its registration stops lapsing. OAuth records live in the root
 * tenant, whichever tenant's scope this is used from.
 */
export interface IApproveClientUseCase {
    execute(client: OAuthClient): Promise<Result<void, UseCaseError>>;
}

export const ApproveClientUseCase = createAbstraction<IApproveClientUseCase>(
    "OAuth/ApproveClientUseCase"
);

export namespace ApproveClientUseCase {
    export type Interface = IApproveClientUseCase;
    export type Error = UseCaseError;
}
