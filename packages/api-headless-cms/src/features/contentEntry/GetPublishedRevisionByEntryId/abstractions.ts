import { createAbstraction } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import type { CmsEntry } from "~/types/index.js";
import type { CmsEntryValues } from "~/types/index.js";
import type { CmsModel } from "~/types/index.js";
import { EntryNotFoundError } from "~/domain/contentEntry/errors.js";
import { type EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import { type EntryPersistenceError } from "~/domain/contentEntry/errors.js";

/**
 * GetPublishedRevisionByEntryId Use Case
 */
export interface IGetPublishedRevisionByEntryIdUseCase {
    execute<T extends CmsEntryValues = CmsEntryValues>(
        model: CmsModel,
        entryId: string
    ): Promise<Result<CmsEntry<T> | null, UseCaseError>>;
}

export interface IGetPublishedRevisionByEntryIdUseCaseErrors {
    notAuthorized: EntryNotAuthorizedError;
    repository: RepositoryError;
}

type UseCaseError =
    IGetPublishedRevisionByEntryIdUseCaseErrors[keyof IGetPublishedRevisionByEntryIdUseCaseErrors];

/** Retrieve the published revision of an entry. */
export const GetPublishedRevisionByEntryIdUseCase =
    createAbstraction<IGetPublishedRevisionByEntryIdUseCase>(
        "GetPublishedRevisionByEntryIdUseCase"
    );

export namespace GetPublishedRevisionByEntryIdUseCase {
    export type Interface = IGetPublishedRevisionByEntryIdUseCase;
    export type Error = UseCaseError;
    export type Return<T extends CmsEntryValues = CmsEntryValues> = Promise<
        Result<CmsEntry<T> | null, UseCaseError>
    >;
}

/**
 * GetPublishedRevisionByEntryIdRepository - Fetches published revision from storage.
 */
export interface IGetPublishedRevisionByEntryIdRepository {
    execute<T extends CmsEntryValues = CmsEntryValues>(
        model: CmsModel,
        entryId: string
    ): Promise<Result<CmsEntry<T> | null, RepositoryError>>;
}

export interface IGetPublishedRevisionByEntryIdRepositoryErrors {
    storage: EntryPersistenceError;
    notFound: EntryNotFoundError;
}

type RepositoryError =
    IGetPublishedRevisionByEntryIdRepositoryErrors[keyof IGetPublishedRevisionByEntryIdRepositoryErrors];

export const GetPublishedRevisionByEntryIdRepository =
    createAbstraction<IGetPublishedRevisionByEntryIdRepository>(
        "GetPublishedRevisionByEntryIdRepository"
    );

export namespace GetPublishedRevisionByEntryIdRepository {
    export type Interface = IGetPublishedRevisionByEntryIdRepository;
    export type Error = RepositoryError;
}
