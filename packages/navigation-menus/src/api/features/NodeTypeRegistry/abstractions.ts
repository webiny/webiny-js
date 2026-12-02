import { createAbstraction } from "@webiny/feature/api";
import type { INavigationNodeType } from "@webiny/api-core/features/navigationMenus/index.js";

export interface INodeTypeRegistry {
    get(type: string): INavigationNodeType | undefined;
    list(): INavigationNodeType[];
}

export const NodeTypeRegistry = createAbstraction<INodeTypeRegistry>(
    "NavigationMenus/NodeTypeRegistry"
);

export namespace NodeTypeRegistry {
    export type Interface = INodeTypeRegistry;
}
