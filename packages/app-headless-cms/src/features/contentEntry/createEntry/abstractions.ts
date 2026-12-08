import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsContentEntry } from "~/types.js";
import type { CmsModel } from "~/types.js";
import type { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import type { EntryValidationError } from "~/domain/contentEntry/errors.js";

export interface ICreateEntryGatewayParams {
    model: CmsModel;
    data: Record<string, unknown>;
    options?: { skipValidation?: boolean };
}

// Gateway

export interface ICreateEntryGateway {
    execute(params: ICreateEntryGatewayParams): Promise<CmsContentEntry>;
}

export const CreateEntryGateway = createAbstraction<ICreateEntryGateway>("CreateEntryGateway");

export namespace CreateEntryGateway {
    export type Interface = ICreateEntryGateway;
    export type Params = ICreateEntryGatewayParams;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<CmsContentEntry>;
}

// Repository

export interface ICreateEntryRepositoryErrors {
    validation: EntryValidationError;
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = ICreateEntryRepositoryErrors[keyof ICreateEntryRepositoryErrors];

export interface ICreateEntryRepository {
    execute(params: ICreateEntryGatewayParams): Promise<Result<CmsContentEntry, RepositoryError>>;
}

export const CreateEntryRepository =
    createAbstraction<ICreateEntryRepository>("CreateEntryRepository");

export namespace CreateEntryRepository {
    export type Interface = ICreateEntryRepository;
    export type Params = ICreateEntryGatewayParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<CmsContentEntry, RepositoryError>>;
}

// UseCase

export interface ICreateEntryErrors {
    validation: EntryValidationError;
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = ICreateEntryErrors[keyof ICreateEntryErrors];

export interface ICreateEntryUseCase {
    execute(params: ICreateEntryGatewayParams): Promise<Result<CmsContentEntry, UseCaseError>>;
}

export const CreateEntryUseCase = createAbstraction<ICreateEntryUseCase>("CreateEntryUseCase");

export namespace CreateEntryUseCase {
    export type Interface = ICreateEntryUseCase;
    export type Params = ICreateEntryGatewayParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CmsContentEntry, UseCaseError>>;
}
