import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { CmsContentEntry } from "~/types.js";
import type { CmsModel } from "~/types.js";
import type { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import type { EntryNotFoundError } from "~/domain/contentEntry/errors.js";

export interface IGetRevisionParams {
    model: CmsModel;
    /** The revision ID, with its version (`abc#0002`). */
    id: string;
}

export interface IGetRevisionErrors {
    notFound: EntryNotFoundError;
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type GetRevisionError = IGetRevisionErrors[keyof IGetRevisionErrors];

// Repository

export interface IGetRevisionRepository {
    execute(params: IGetRevisionParams): Promise<Result<CmsContentEntry, GetRevisionError>>;
}

export const GetRevisionRepository =
    createAbstraction<IGetRevisionRepository>("GetRevisionRepository");

export namespace GetRevisionRepository {
    export type Interface = IGetRevisionRepository;
    export type Params = IGetRevisionParams;
    export type Error = GetRevisionError;
    export type Return = Promise<Result<CmsContentEntry, GetRevisionError>>;
}

// UseCase

/**
 * Reads one revision of an entry to look at it, next to the one that is open. Unlike
 * `GetEntryUseCase`, it leaves the entries list cache alone: that cache holds one revision per
 * entry, and reading an older one must not put it in the list in place of the latest.
 */
export interface IGetRevisionUseCase {
    execute(params: IGetRevisionParams): Promise<Result<CmsContentEntry, GetRevisionError>>;
}

export const GetRevisionUseCase = createAbstraction<IGetRevisionUseCase>("GetRevisionUseCase");

export namespace GetRevisionUseCase {
    export type Interface = IGetRevisionUseCase;
    export type Params = IGetRevisionParams;
    export type Error = GetRevisionError;
    export type Return = Promise<Result<CmsContentEntry, GetRevisionError>>;
}
