import { createAbstraction } from "@webiny/feature/api";
import type { NavigationNodeType } from "~/api/contracts/index.js";

export interface INodeTypeRegistry {
    get(type: string): NavigationNodeType.Interface | undefined;
    list(): NavigationNodeType.Interface[];
}

export const NodeTypeRegistry = createAbstraction<INodeTypeRegistry>(
    "NavigationMenus/NodeTypeRegistry"
);

export namespace NodeTypeRegistry {
    export type Interface = INodeTypeRegistry;
}
