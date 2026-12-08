import { createAbstraction } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import type { CmsEntry } from "~/types/index.js";
import type { CmsEntryValues } from "~/types/index.js";
import type { CmsModel } from "~/types/index.js";
import type { UpdateCmsEntryInput } from "~/types/index.js";
import type { UpdateCmsEntryOptionsInput } from "~/types/index.js";
import type { EntryAlreadyExistsError } from "~/domain/contentEntry/errors.js";
import type { EntryLockedError } from "~/domain/contentEntry/errors.js";
import type { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import type { EntryNotFoundError } from "~/domain/contentEntry/errors.js";
import type { EntryPersistenceError } from "~/domain/contentEntry/errors.js";
import type { EntryValidationError } from "~/domain/contentEntry/errors.js";

/**
 * UpdateSingletonEntry Use Case
 *
 * Updates a revision of the singleton entry.
 */
export interface IUpdateSingletonEntryUseCase {
    execute<T extends CmsEntryValues = CmsEntryValues>(
        model: CmsModel,
        revision: string,
        data: UpdateCmsEntryInput<T>,
        options?: UpdateCmsEntryOptionsInput
    ): Promise<Result<CmsEntry<T>, UseCaseError>>;
}

export interface IUpdateSingletonEntryUseCaseErrors {
    notFound: EntryNotFoundError;
    notAuthorized: EntryNotAuthorizedError;
    alreadyExists: EntryAlreadyExistsError;
    validation: EntryValidationError;
    persistence: EntryPersistenceError;
    locked: EntryLockedError;
}

type UseCaseError = IUpdateSingletonEntryUseCaseErrors[keyof IUpdateSingletonEntryUseCaseErrors];

/** Update a singleton content entry. */
export const UpdateSingletonEntryUseCase = createAbstraction<IUpdateSingletonEntryUseCase>(
    "UpdateSingletonEntryUseCase"
);

export namespace UpdateSingletonEntryUseCase {
    export type Interface = IUpdateSingletonEntryUseCase;
    export type Input<T extends CmsEntryValues = CmsEntryValues> = UpdateCmsEntryInput<T>;
    export type Options = UpdateCmsEntryOptionsInput;

    export type Error = UseCaseError;
    export type Return<T extends CmsEntryValues = CmsEntryValues> = Promise<
        Result<CmsEntry<T>, UseCaseError>
    >;
}
