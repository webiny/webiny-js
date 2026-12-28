import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { CodeChanges } from "~/admin/domain/settings/CodeChanges.js";

export interface IGetCodeChangesRepositoryErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IGetCodeChangesRepositoryErrors[keyof IGetCodeChangesRepositoryErrors];

export interface IGetCodeChangesRepository {
    execute(): Promise<Result<CodeChanges, RepositoryError>>;
}

export const GetCodeChangesRepository = createAbstraction<IGetCodeChangesRepository>(
    "NavigationMenus/GetCodeChangesRepository"
);

export namespace GetCodeChangesRepository {
    export type Interface = IGetCodeChangesRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<CodeChanges, RepositoryError>>;
}
