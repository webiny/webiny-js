import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { NodeFieldsData } from "~/admin/domain/NodeFieldDefinition.js";

export interface IListNodeFieldsRepositoryErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type RepositoryError = IListNodeFieldsRepositoryErrors[keyof IListNodeFieldsRepositoryErrors];

export interface IListNodeFieldsRepository {
    execute(): Promise<Result<NodeFieldsData, RepositoryError>>;
}

export const ListNodeFieldsRepository = createAbstraction<IListNodeFieldsRepository>(
    "NavigationMenus/ListNodeFieldsRepository"
);

export namespace ListNodeFieldsRepository {
    export type Interface = IListNodeFieldsRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<NodeFieldsData, RepositoryError>>;
}
