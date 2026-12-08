import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsContentEntryRevision } from "~/types.js";
import type { CmsModel } from "~/types.js";
import type { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import type { EntryNotFoundError } from "~/domain/contentEntry/errors.js";

export interface IListRevisionsParams {
    model: CmsModel;
    entryId: string;
}

// Gateway

export interface IListRevisionsGateway {
    execute(params: IListRevisionsParams): Promise<CmsContentEntryRevision[]>;
}

export const ListRevisionsGateway =
    createAbstraction<IListRevisionsGateway>("ListRevisionsGateway");

export namespace ListRevisionsGateway {
    export type Interface = IListRevisionsGateway;
    export type Params = IListRevisionsParams;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<CmsContentEntryRevision[]>;
}

// Repository

export interface IListRevisionsRepositoryErrors {
    notFound: EntryNotFoundError;
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IListRevisionsRepositoryErrors[keyof IListRevisionsRepositoryErrors];

export interface IListRevisionsRepository {
    execute(
        params: IListRevisionsParams
    ): Promise<Result<CmsContentEntryRevision[], RepositoryError>>;
}

export const ListRevisionsRepository =
    createAbstraction<IListRevisionsRepository>("ListRevisionsRepository");

export namespace ListRevisionsRepository {
    export type Interface = IListRevisionsRepository;
    export type Params = IListRevisionsParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<CmsContentEntryRevision[], RepositoryError>>;
}

// UseCase

export interface IListRevisionsErrors {
    notFound: EntryNotFoundError;
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListRevisionsErrors[keyof IListRevisionsErrors];

export interface IListRevisionsUseCase {
    execute(params: IListRevisionsParams): Promise<Result<CmsContentEntryRevision[], UseCaseError>>;
}

export const ListRevisionsUseCase =
    createAbstraction<IListRevisionsUseCase>("ListRevisionsUseCase");

export namespace ListRevisionsUseCase {
    export type Interface = IListRevisionsUseCase;
    export type Params = IListRevisionsParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CmsContentEntryRevision[], UseCaseError>>;
}
