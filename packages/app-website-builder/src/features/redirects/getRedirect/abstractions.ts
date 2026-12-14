import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { RedirectDto } from "~/domain/Redirect/RedirectDto.js";
import type { RedirectNotFoundError } from "~/domain/Redirect/errors.js";

/*
 * Reads a redirect from the redirects list cache. It reads memory only, so it stays synchronous
 * (observers call it while rendering), but a redirect that isn't in the cache is a failure, not
 * `undefined`.
 */

export interface GetRedirectParams {
    id: string;
}

// Use Case

/**
 * The errors reading a redirect can fail with. Extensions add their own with a module
 * augmentation of this interface.
 */
export interface IGetRedirectErrors {
    notFound: RedirectNotFoundError;
}

type UseCaseError = IGetRedirectErrors[keyof IGetRedirectErrors];

export interface IGetRedirectUseCase {
    execute(params: GetRedirectParams): Result<RedirectDto, UseCaseError>;
}

export const GetRedirectUseCase = createAbstraction<IGetRedirectUseCase>(
    "WebsiteBuilder/GetRedirectUseCase"
);

export namespace GetRedirectUseCase {
    export type Interface = IGetRedirectUseCase;
    export type Params = GetRedirectParams;
    export type Error = UseCaseError;
    export type Return = Result<RedirectDto, UseCaseError>;
}

// Repository

export interface IGetRedirectRepositoryErrors {
    notFound: RedirectNotFoundError;
}

type RepositoryError = IGetRedirectRepositoryErrors[keyof IGetRedirectRepositoryErrors];

export interface IGetRedirectRepository {
    execute(params: GetRedirectParams): Result<RedirectDto, RepositoryError>;
}

export const GetRedirectRepository = createAbstraction<IGetRedirectRepository>(
    "WebsiteBuilder/GetRedirectRepository"
);

export namespace GetRedirectRepository {
    export type Interface = IGetRedirectRepository;
    export type Error = RepositoryError;
    export type Return = Result<RedirectDto, RepositoryError>;
}
