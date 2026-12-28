import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { NodeTypeInfo } from "~/admin/domain/NodeTypeInfo.js";

export interface IListNodeTypesRepositoryErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type RepositoryError = IListNodeTypesRepositoryErrors[keyof IListNodeTypesRepositoryErrors];

export interface IListNodeTypesRepository {
    execute(): Promise<Result<NodeTypeInfo[], RepositoryError>>;
}

export const ListNodeTypesRepository = createAbstraction<IListNodeTypesRepository>(
    "NavigationMenus/ListNodeTypesRepository"
);

export namespace ListNodeTypesRepository {
    export type Interface = IListNodeTypesRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<NodeTypeInfo[], RepositoryError>>;
}
