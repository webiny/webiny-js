import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WbPageOption } from "~/admin/domain/WbPageOption.js";

export interface IGetPagesByEntryIdsErrors {
    domain: DomainError;
}

type UseCaseError = IGetPagesByEntryIdsErrors[keyof IGetPagesByEntryIdsErrors];

export interface IGetPagesByEntryIdsUseCase {
    execute(
        entryIds: string[],
        language: string | null
    ): Promise<Result<WbPageOption[], UseCaseError>>;
}

export const GetPagesByEntryIdsUseCase = createAbstraction<IGetPagesByEntryIdsUseCase>(
    "NavigationMenusWb/GetPagesByEntryIdsUseCase"
);

export namespace GetPagesByEntryIdsUseCase {
    export type Interface = IGetPagesByEntryIdsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<WbPageOption[], UseCaseError>>;
}
