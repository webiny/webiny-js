import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { CmsContentEntry } from "~/types.js";
import type { CmsModel } from "~/types.js";
import type { EntryNotFoundError } from "~/domain/contentEntry/errors.js";

export interface IGetLatestSingletonEntryErrors {
    notFound: EntryNotFoundError;
    domain: DomainError;
}

type UseCaseError = IGetLatestSingletonEntryErrors[keyof IGetLatestSingletonEntryErrors];

export interface IGetLatestSingletonEntryUseCase {
    execute(model: CmsModel): Promise<Result<CmsContentEntry, UseCaseError>>;
}

export const GetLatestSingletonEntryUseCase = createAbstraction<IGetLatestSingletonEntryUseCase>(
    "GetLatestSingletonEntryUseCase"
);

export namespace GetLatestSingletonEntryUseCase {
    export type Interface = IGetLatestSingletonEntryUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CmsContentEntry, UseCaseError>>;
}
