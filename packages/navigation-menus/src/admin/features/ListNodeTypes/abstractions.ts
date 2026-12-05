import { createAbstraction } from "@webiny/feature/admin";
import type { NodeTypeInfo } from "~/admin/domain/NodeTypeInfo.js";

export interface IListNodeTypesGateway {
    execute(): Promise<NodeTypeInfo[]>;
}

export const ListNodeTypesGateway = createAbstraction<IListNodeTypesGateway>(
    "NavigationMenus/ListNodeTypesGateway"
);

export namespace ListNodeTypesGateway {
    export type Interface = IListNodeTypesGateway;
}

export interface IListNodeTypesUseCase {
    execute(): Promise<NodeTypeInfo[]>;
}

export const ListNodeTypesUseCase = createAbstraction<IListNodeTypesUseCase>(
    "NavigationMenus/ListNodeTypesUseCase"
);

export namespace ListNodeTypesUseCase {
    export type Interface = IListNodeTypesUseCase;
}
