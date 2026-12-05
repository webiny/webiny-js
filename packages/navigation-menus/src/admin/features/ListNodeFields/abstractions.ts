import { createAbstraction } from "@webiny/feature/admin";
import type { NodeFieldsData } from "~/admin/domain/NodeFieldDefinition.js";

export interface IListNodeFieldsGateway {
    execute(): Promise<NodeFieldsData>;
}

export const ListNodeFieldsGateway = createAbstraction<IListNodeFieldsGateway>(
    "NavigationMenus/ListNodeFieldsGateway"
);

export namespace ListNodeFieldsGateway {
    export type Interface = IListNodeFieldsGateway;
}

export interface IListNodeFieldsUseCase {
    execute(): Promise<NodeFieldsData>;
}

export const ListNodeFieldsUseCase = createAbstraction<IListNodeFieldsUseCase>(
    "NavigationMenus/ListNodeFieldsUseCase"
);

export namespace ListNodeFieldsUseCase {
    export type Interface = IListNodeFieldsUseCase;
}
