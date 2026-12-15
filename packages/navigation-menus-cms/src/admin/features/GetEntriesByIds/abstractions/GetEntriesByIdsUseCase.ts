import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { CmsEntryOption } from "~/admin/domain/CmsEntryOption.js";

export interface IGetEntriesByIdsErrors {
    domain: DomainError;
}

type UseCaseError = IGetEntriesByIdsErrors[keyof IGetEntriesByIdsErrors];

export interface IGetEntriesByIdsUseCase {
    execute(modelId: string, entryIds: string[]): Promise<Result<CmsEntryOption[], UseCaseError>>;
}

export const GetEntriesByIdsUseCase = createAbstraction<IGetEntriesByIdsUseCase>(
    "NavigationMenusCms/GetEntriesByIdsUseCase"
);

export namespace GetEntriesByIdsUseCase {
    export type Interface = IGetEntriesByIdsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CmsEntryOption[], UseCaseError>>;
}
