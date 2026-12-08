import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { Redirect } from "~/domain/Redirect/Redirect.js";
import type { RedirectNotAuthorizedError } from "~/domain/Redirect/errors.js";
import type { RedirectPersistenceError } from "~/domain/Redirect/errors.js";
import type { RedirectValidationError } from "~/domain/Redirect/errors.js";
import type { WbLocation } from "~/types.js";

// Use Case

export interface CreateRedirectUseCaseParams {
    location: WbLocation;
    redirectFrom: string;
    redirectTo: string;
    redirectType: string;
    isEnabled: boolean;
}

/**
 * The errors creating a redirect can fail with. Extensions add their own with a module
 * augmentation of this interface.
 */
export interface ICreateRedirectErrors {
    notAuthorized: RedirectNotAuthorizedError;
    validation: RedirectValidationError;
    persistence: RedirectPersistenceError;
    domain: DomainError;
}

type UseCaseError = ICreateRedirectErrors[keyof ICreateRedirectErrors];

export interface ICreateRedirectUseCase {
    execute(params: CreateRedirectUseCaseParams): Promise<Result<Redirect, UseCaseError>>;
}

export const CreateRedirectUseCase = createAbstraction<ICreateRedirectUseCase>(
    "WebsiteBuilder/CreateRedirectUseCase"
);

export namespace CreateRedirectUseCase {
    export type Interface = ICreateRedirectUseCase;
    export type Params = CreateRedirectUseCaseParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Redirect, UseCaseError>>;
}

// Repository

export interface ICreateRedirectRepositoryErrors {
    notAuthorized: RedirectNotAuthorizedError;
    validation: RedirectValidationError;
    persistence: RedirectPersistenceError;
    domain: DomainError;
}

type RepositoryError = ICreateRedirectRepositoryErrors[keyof ICreateRedirectRepositoryErrors];

export interface ICreateRedirectRepository {
    execute(params: CreateRedirectGatewayParams): Promise<Result<Redirect, RepositoryError>>;
}

export const CreateRedirectRepository = createAbstraction<ICreateRedirectRepository>(
    "WebsiteBuilder/CreateRedirectRepository"
);

export namespace CreateRedirectRepository {
    export type Interface = ICreateRedirectRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<Redirect, RepositoryError>>;
}

// Gateway

export interface CreateRedirectGatewayParams {
    location: WbLocation;
    redirectFrom: string;
    redirectTo: string;
    redirectType: string;
    isEnabled: boolean;
}

export interface ICreateRedirectGateway {
    /**
     * Resolves with the created redirect. Throws `GatewayError` on any failure.
     */
    execute(params: CreateRedirectGatewayParams): Promise<Redirect>;
}

export const CreateRedirectGateway = createAbstraction<ICreateRedirectGateway>(
    "WebsiteBuilder/CreateRedirectGateway"
);

export namespace CreateRedirectGateway {
    export type Interface = ICreateRedirectGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<Redirect>;
}
