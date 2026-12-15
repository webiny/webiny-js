import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NodeFieldDefinition } from "~/api/features/NodeFields/types.js";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";

export interface NodeFieldList {
    fields: NodeFieldDefinition[];
    layout: string[][];
}

type IListNodeFieldsError = NavigationMenuNotAuthorizedError;

export interface IListNodeFieldsUseCase {
    execute(): Promise<Result<NodeFieldList, IListNodeFieldsError>>;
}

export const ListNodeFieldsUseCase = createAbstraction<IListNodeFieldsUseCase>(
    "NavigationMenus/ListNodeFieldsUseCase"
);

export namespace ListNodeFieldsUseCase {
    export type Interface = IListNodeFieldsUseCase;
    export type Output = NodeFieldList;
    export type Error = IListNodeFieldsError;
}
