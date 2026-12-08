import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { RedirectNotAuthorizedError } from "~/domain/Redirect/errors.js";
import type { RedirectNotFoundError } from "~/domain/Redirect/errors.js";
import type { RedirectPersistenceError } from "~/domain/Redirect/errors.js";

export interface DeleteRedirectParams {
    id: string;
}

// Use Case

/**
 * The errors deleting a redirect can fail with. Extensions add their own with a module
 * augmentation of this interface.
 */
export interface IDeleteRedirectErrors {
    notFound: RedirectNotFoundError;
    notAuthorized: RedirectNotAuthorizedError;
    persistence: RedirectPersistenceError;
    domain: DomainError;
}

type UseCaseError = IDeleteRedirectErrors[keyof IDeleteRedirectErrors];

export interface IDeleteRedirectUseCase {
    execute(params: DeleteRedirectParams): Promise<Result<void, UseCaseError>>;
}

export const DeleteRedirectUseCase = createAbstraction<IDeleteRedirectUseCase>(
    "WebsiteBuilder/DeleteRedirectUseCase"
);

export namespace DeleteRedirectUseCase {
    export type Interface = IDeleteRedirectUseCase;
    export type Params = DeleteRedirectParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}

// Repository

export interface IDeleteRedirectRepositoryErrors {
    notFound: RedirectNotFoundError;
    notAuthorized: RedirectNotAuthorizedError;
    persistence: RedirectPersistenceError;
    domain: DomainError;
}

type RepositoryError = IDeleteRedirectRepositoryErrors[keyof IDeleteRedirectRepositoryErrors];

export interface IDeleteRedirectRepository {
    execute(params: DeleteRedirectParams): Promise<Result<void, RepositoryError>>;
}

export const DeleteRedirectRepository = createAbstraction<IDeleteRedirectRepository>(
    "WebsiteBuilder/DeleteRedirectRepository"
);

export namespace DeleteRedirectRepository {
    export type Interface = IDeleteRedirectRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}

// Gateway

export interface IDeleteRedirectGateway {
    /**
     * Throws `GatewayError` on any failure.
     */
    execute(params: DeleteRedirectParams): Promise<void>;
}

export const DeleteRedirectGateway = createAbstraction<IDeleteRedirectGateway>(
    "WebsiteBuilder/DeleteRedirectGateway"
);

export namespace DeleteRedirectGateway {
    export type Interface = IDeleteRedirectGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}
