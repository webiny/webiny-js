import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";

export interface IRebuildAllMenusRepositoryErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IRebuildAllMenusRepositoryErrors[keyof IRebuildAllMenusRepositoryErrors];

export interface IRebuildAllMenusRepository {
    execute(): Promise<Result<void, RepositoryError>>;
}

export const RebuildAllMenusRepository = createAbstraction<IRebuildAllMenusRepository>(
    "NavigationMenus/RebuildAllMenusRepository"
);

export namespace RebuildAllMenusRepository {
    export type Interface = IRebuildAllMenusRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}
