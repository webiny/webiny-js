import { createAbstraction } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import type { CmsEntryUniqueValue } from "~/types/index.js";
import type { CmsModel } from "~/types/index.js";
import type { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import type { EntryPersistenceError } from "~/domain/contentEntry/errors.js";
import type { FieldNotSearchableError } from "./errors.js";
import type { InvalidWhereConditionError } from "./errors.js";

export interface GetUniqueFieldValuesParams {
    where: {
        latest?: boolean;
        published?: boolean;
        createdBy?: string;
        [key: string]: any;
    };
    fieldId: string;
}

/**
 * GetUniqueFieldValues Use Case - Fetches unique values for a specific field.
 * Used for filtering/autocomplete in the UI.
 */
export interface IGetUniqueFieldValuesUseCase {
    execute(
        model: CmsModel,
        params: GetUniqueFieldValuesParams
    ): Promise<Result<CmsEntryUniqueValue[], UseCaseError>>;
}

export interface IGetUniqueFieldValuesUseCaseErrors {
    notAuthorized: EntryNotAuthorizedError;
    storage: EntryPersistenceError;
    fieldNotSearchable: FieldNotSearchableError;
    invalidWhere: InvalidWhereConditionError;
}

type UseCaseError = IGetUniqueFieldValuesUseCaseErrors[keyof IGetUniqueFieldValuesUseCaseErrors];

export const GetUniqueFieldValuesUseCase = createAbstraction<IGetUniqueFieldValuesUseCase>(
    "GetUniqueFieldValuesUseCase"
);

export namespace GetUniqueFieldValuesUseCase {
    export type Interface = IGetUniqueFieldValuesUseCase;
    export type Params = GetUniqueFieldValuesParams;

    export type Error = UseCaseError;
    export type Return = Promise<Result<CmsEntryUniqueValue[], UseCaseError>>;
}

/**
 * GetUniqueFieldValuesRepository - Fetches unique field values from storage.
 */
export interface IGetUniqueFieldValuesRepository {
    execute(
        model: CmsModel,
        params: GetUniqueFieldValuesParams
    ): Promise<Result<CmsEntryUniqueValue[], RepositoryError>>;
}

export interface IGetUniqueFieldValuesRepositoryErrors {
    storage: EntryPersistenceError;
}

type RepositoryError =
    IGetUniqueFieldValuesRepositoryErrors[keyof IGetUniqueFieldValuesRepositoryErrors];

export const GetUniqueFieldValuesRepository = createAbstraction<IGetUniqueFieldValuesRepository>(
    "GetUniqueFieldValuesRepository"
);

export namespace GetUniqueFieldValuesRepository {
    export type Interface = IGetUniqueFieldValuesRepository;
    export type Error = RepositoryError;
}
