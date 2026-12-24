import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { CmsEntryOption } from "~/admin/domain/CmsEntryOption.js";

export interface IGetEntriesByIdsRepositoryErrors {
    domain: DomainError;
}

type RepositoryError = IGetEntriesByIdsRepositoryErrors[keyof IGetEntriesByIdsRepositoryErrors];

export interface IGetEntriesByIdsRepository {
    execute(
        modelId: string,
        entryIds: string[]
    ): Promise<Result<CmsEntryOption[], RepositoryError>>;
}

export const GetEntriesByIdsRepository = createAbstraction<IGetEntriesByIdsRepository>(
    "NavigationMenusCms/GetEntriesByIdsRepository"
);

export namespace GetEntriesByIdsRepository {
    export type Interface = IGetEntriesByIdsRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<CmsEntryOption[], RepositoryError>>;
}
