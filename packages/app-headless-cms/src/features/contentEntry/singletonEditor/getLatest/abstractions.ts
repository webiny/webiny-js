import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsContentEntry, CmsModel } from "~/types.js";
import type { EntryNotFoundError } from "~/domain/contentEntry/errors.js";

export interface IGetLatestSingletonEntryErrors {
    notFound: EntryNotFoundError;
    gateway: GatewayError;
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
