import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsContentEntry } from "~/types.js";
import type { CmsModel } from "~/types.js";
import type { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import type { EntryNotFoundError } from "~/domain/contentEntry/errors.js";
import type { EntryValidationError } from "~/domain/contentEntry/errors.js";

export interface ICreateRevisionFromParams {
    model: CmsModel;
    revisionId: string;
    data?: Record<string, unknown>;
    options?: { skipValidation?: boolean };
}

// Gateway

export interface ICreateRevisionFromGateway {
    // `null` when the API answers with no entry and no error.
    execute(params: ICreateRevisionFromParams): Promise<CmsContentEntry | null>;
}

export const CreateRevisionFromGateway = createAbstraction<ICreateRevisionFromGateway>(
    "CreateRevisionFromGateway"
);

export namespace CreateRevisionFromGateway {
    export type Interface = ICreateRevisionFromGateway;
    export type Params = ICreateRevisionFromParams;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<CmsContentEntry | null>;
}

// Repository

export interface ICreateRevisionFromRepositoryErrors {
    validation: EntryValidationError;
    notFound: EntryNotFoundError;
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError =
    ICreateRevisionFromRepositoryErrors[keyof ICreateRevisionFromRepositoryErrors];

export interface ICreateRevisionFromRepository {
    execute(params: ICreateRevisionFromParams): Promise<Result<CmsContentEntry, RepositoryError>>;
}

export const CreateRevisionFromRepository = createAbstraction<ICreateRevisionFromRepository>(
    "CreateRevisionFromRepository"
);

export namespace CreateRevisionFromRepository {
    export type Interface = ICreateRevisionFromRepository;
    export type Params = ICreateRevisionFromParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<CmsContentEntry, RepositoryError>>;
}

// UseCase

export interface ICreateRevisionFromErrors {
    validation: EntryValidationError;
    notFound: EntryNotFoundError;
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = ICreateRevisionFromErrors[keyof ICreateRevisionFromErrors];

export interface ICreateRevisionFromUseCase {
    execute(params: ICreateRevisionFromParams): Promise<Result<CmsContentEntry, UseCaseError>>;
}

export const CreateRevisionFromUseCase = createAbstraction<ICreateRevisionFromUseCase>(
    "CreateRevisionFromUseCase"
);

export namespace CreateRevisionFromUseCase {
    export type Interface = ICreateRevisionFromUseCase;
    export type Params = ICreateRevisionFromParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CmsContentEntry, UseCaseError>>;
}
