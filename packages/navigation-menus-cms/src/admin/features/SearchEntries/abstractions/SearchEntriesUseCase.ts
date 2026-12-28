import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { CmsEntryOption } from "~/admin/domain/CmsEntryOption.js";

export interface ISearchEntriesErrors {
    domain: DomainError;
}

type UseCaseError = ISearchEntriesErrors[keyof ISearchEntriesErrors];

export interface ISearchEntriesUseCase {
    execute(modelId: string, query: string): Promise<Result<CmsEntryOption[], UseCaseError>>;
}

export const SearchEntriesUseCase = createAbstraction<ISearchEntriesUseCase>(
    "NavigationMenusCms/SearchEntriesUseCase"
);

export namespace SearchEntriesUseCase {
    export type Interface = ISearchEntriesUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CmsEntryOption[], UseCaseError>>;
}
