import { createAbstraction } from "@webiny/feature/api";
import type { INavigationNodeType } from "./types.js";
import type { NavigationMenuNode } from "./types.js";
import type { NavigationNodeResolution } from "./types.js";
import type { NavigationNodeTypeContext } from "./types.js";

export const NavigationNodeType = createAbstraction<INavigationNodeType>(
    "NavigationMenus/NodeType"
);

export namespace NavigationNodeType {
    export type Interface = INavigationNodeType;
    export type Node = NavigationMenuNode;
    export type Context = NavigationNodeTypeContext;
    export type Resolution = NavigationNodeResolution;
}
