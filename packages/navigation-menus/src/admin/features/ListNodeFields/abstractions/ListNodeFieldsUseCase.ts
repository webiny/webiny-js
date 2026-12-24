import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { NodeFieldsData } from "~/admin/domain/NodeFieldDefinition.js";

export interface IListNodeFieldsErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type UseCaseError = IListNodeFieldsErrors[keyof IListNodeFieldsErrors];

export interface IListNodeFieldsUseCase {
    execute(): Promise<Result<NodeFieldsData, UseCaseError>>;
}

export const ListNodeFieldsUseCase = createAbstraction<IListNodeFieldsUseCase>(
    "NavigationMenus/ListNodeFieldsUseCase"
);

export namespace ListNodeFieldsUseCase {
    export type Interface = IListNodeFieldsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<NodeFieldsData, UseCaseError>>;
}
