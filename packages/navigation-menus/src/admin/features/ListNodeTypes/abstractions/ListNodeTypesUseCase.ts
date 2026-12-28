import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { NodeTypeInfo } from "~/admin/domain/NodeTypeInfo.js";

export interface IListNodeTypesErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type UseCaseError = IListNodeTypesErrors[keyof IListNodeTypesErrors];

export interface IListNodeTypesUseCase {
    execute(): Promise<Result<NodeTypeInfo[], UseCaseError>>;
}

export const ListNodeTypesUseCase = createAbstraction<IListNodeTypesUseCase>(
    "NavigationMenus/ListNodeTypesUseCase"
);

export namespace ListNodeTypesUseCase {
    export type Interface = IListNodeTypesUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<NodeTypeInfo[], UseCaseError>>;
}
