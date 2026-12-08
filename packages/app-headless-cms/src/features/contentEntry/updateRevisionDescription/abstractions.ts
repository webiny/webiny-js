import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsContentEntry } from "~/types.js";
import type { CmsModel } from "~/types.js";
import type { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import type { EntryNotFoundError } from "~/domain/contentEntry/errors.js";

export interface IUpdateRevisionDescriptionParams {
    model: CmsModel;
    id: string;
    revisionDescription: string;
}

// Gateway

export interface IUpdateRevisionDescriptionGateway {
    // `null` when the API answers with no entry and no error.
    execute(params: IUpdateRevisionDescriptionParams): Promise<CmsContentEntry | null>;
}

export const UpdateRevisionDescriptionGateway =
    createAbstraction<IUpdateRevisionDescriptionGateway>("UpdateRevisionDescriptionGateway");

export namespace UpdateRevisionDescriptionGateway {
    export type Interface = IUpdateRevisionDescriptionGateway;
    export type Params = IUpdateRevisionDescriptionParams;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<CmsContentEntry | null>;
}

// Repository

export interface IUpdateRevisionDescriptionRepositoryErrors {
    notFound: EntryNotFoundError;
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError =
    IUpdateRevisionDescriptionRepositoryErrors[keyof IUpdateRevisionDescriptionRepositoryErrors];

export interface IUpdateRevisionDescriptionRepository {
    execute(
        params: IUpdateRevisionDescriptionParams
    ): Promise<Result<CmsContentEntry, RepositoryError>>;
}

export const UpdateRevisionDescriptionRepository =
    createAbstraction<IUpdateRevisionDescriptionRepository>("UpdateRevisionDescriptionRepository");

export namespace UpdateRevisionDescriptionRepository {
    export type Interface = IUpdateRevisionDescriptionRepository;
    export type Params = IUpdateRevisionDescriptionParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<CmsContentEntry, RepositoryError>>;
}

// UseCase

export interface IUpdateRevisionDescriptionErrors {
    notFound: EntryNotFoundError;
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IUpdateRevisionDescriptionErrors[keyof IUpdateRevisionDescriptionErrors];

export interface IUpdateRevisionDescriptionUseCase {
    execute(
        params: IUpdateRevisionDescriptionParams
    ): Promise<Result<CmsContentEntry, UseCaseError>>;
}

export const UpdateRevisionDescriptionUseCase =
    createAbstraction<IUpdateRevisionDescriptionUseCase>("UpdateRevisionDescriptionUseCase");

export namespace UpdateRevisionDescriptionUseCase {
    export type Interface = IUpdateRevisionDescriptionUseCase;
    export type Params = IUpdateRevisionDescriptionParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CmsContentEntry, UseCaseError>>;
}
