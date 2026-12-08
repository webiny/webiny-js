import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { RedirectNotAuthorizedError } from "~/domain/Redirect/errors.js";
import type { RedirectNotFoundError } from "~/domain/Redirect/errors.js";
import type { RedirectPersistenceError } from "~/domain/Redirect/errors.js";

export interface MoveRedirectParams {
    id: string;
    folderId: string;
}

// Use Case

/**
 * The errors moving a redirect to another folder can fail with. Extensions add their own with a module
 * augmentation of this interface.
 */
export interface IMoveRedirectErrors {
    notFound: RedirectNotFoundError;
    notAuthorized: RedirectNotAuthorizedError;
    persistence: RedirectPersistenceError;
    domain: DomainError;
}

type UseCaseError = IMoveRedirectErrors[keyof IMoveRedirectErrors];

export interface IMoveRedirectUseCase {
    execute(params: MoveRedirectParams): Promise<Result<void, UseCaseError>>;
}

export const MoveRedirectUseCase = createAbstraction<IMoveRedirectUseCase>(
    "WebsiteBuilder/MoveRedirectUseCase"
);

export namespace MoveRedirectUseCase {
    export type Interface = IMoveRedirectUseCase;
    export type Params = MoveRedirectParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}

// Repository

export interface IMoveRedirectRepositoryErrors {
    notFound: RedirectNotFoundError;
    notAuthorized: RedirectNotAuthorizedError;
    persistence: RedirectPersistenceError;
    domain: DomainError;
}

type RepositoryError = IMoveRedirectRepositoryErrors[keyof IMoveRedirectRepositoryErrors];

export interface IMoveRedirectRepository {
    execute(params: MoveRedirectParams): Promise<Result<void, RepositoryError>>;
}

export const MoveRedirectRepository = createAbstraction<IMoveRedirectRepository>(
    "WebsiteBuilder/MoveRedirectRepository"
);

export namespace MoveRedirectRepository {
    export type Interface = IMoveRedirectRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}

// Gateway

export interface IMoveRedirectGateway {
    /**
     * Throws `GatewayError` on any failure.
     */
    execute(params: MoveRedirectParams): Promise<void>;
}

export const MoveRedirectGateway = createAbstraction<IMoveRedirectGateway>(
    "WebsiteBuilder/MoveRedirectGateway"
);

export namespace MoveRedirectGateway {
    export type Interface = IMoveRedirectGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}
