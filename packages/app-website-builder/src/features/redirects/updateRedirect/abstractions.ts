import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { Redirect } from "~/domain/Redirect/Redirect.js";
import type { RedirectNotAuthorizedError } from "~/domain/Redirect/errors.js";
import type { RedirectNotFoundError } from "~/domain/Redirect/errors.js";
import type { RedirectPersistenceError } from "~/domain/Redirect/errors.js";
import type { RedirectValidationError } from "~/domain/Redirect/errors.js";

export interface UpdateRedirectParams {
    id: string;
    redirectFrom: string;
    redirectTo: string;
    redirectType: string;
    isEnabled: boolean;
}

// Use Case

/**
 * The errors updating a redirect can fail with. Extensions add their own with a module
 * augmentation of this interface.
 */
export interface IUpdateRedirectErrors {
    notFound: RedirectNotFoundError;
    notAuthorized: RedirectNotAuthorizedError;
    validation: RedirectValidationError;
    persistence: RedirectPersistenceError;
    domain: DomainError;
}

type UseCaseError = IUpdateRedirectErrors[keyof IUpdateRedirectErrors];

export interface IUpdateRedirectUseCase {
    execute(params: UpdateRedirectParams): Promise<Result<Redirect, UseCaseError>>;
}

export const UpdateRedirectUseCase = createAbstraction<IUpdateRedirectUseCase>(
    "WebsiteBuilder/UpdateRedirectUseCase"
);

export namespace UpdateRedirectUseCase {
    export type Interface = IUpdateRedirectUseCase;
    export type Params = UpdateRedirectParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Redirect, UseCaseError>>;
}

// Repository

export interface IUpdateRedirectRepositoryErrors {
    notFound: RedirectNotFoundError;
    notAuthorized: RedirectNotAuthorizedError;
    validation: RedirectValidationError;
    persistence: RedirectPersistenceError;
    domain: DomainError;
}

type RepositoryError = IUpdateRedirectRepositoryErrors[keyof IUpdateRedirectRepositoryErrors];

export interface IUpdateRedirectRepository {
    execute(params: UpdateRedirectParams): Promise<Result<Redirect, RepositoryError>>;
}

export const UpdateRedirectRepository = createAbstraction<IUpdateRedirectRepository>(
    "WebsiteBuilder/UpdateRedirectRepository"
);

export namespace UpdateRedirectRepository {
    export type Interface = IUpdateRedirectRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<Redirect, RepositoryError>>;
}

// Gateway

export interface IUpdateRedirectGateway {
    /**
     * Resolves with the updated redirect, or `null` when the API returned no redirect and no
     * error. Throws `GatewayError` on any failure.
     */
    execute(params: UpdateRedirectParams): Promise<Redirect | null>;
}

export const UpdateRedirectGateway = createAbstraction<IUpdateRedirectGateway>(
    "WebsiteBuilder/UpdateRedirectGateway"
);

export namespace UpdateRedirectGateway {
    export type Interface = IUpdateRedirectGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<Redirect | null>;
}
