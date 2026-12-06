import { createAbstraction } from "@webiny/feature/api";
import type {
    INavigationNodeType,
    NavigationMenuNode,
    NavigationNodeResolution,
    NavigationNodeTypeContext
} from "./types.js";

export const NavigationNodeType = createAbstraction<INavigationNodeType>(
    "NavigationMenus/NodeType"
);

export namespace NavigationNodeType {
    export type Interface = INavigationNodeType;
    export type Node = NavigationMenuNode;
    export type Context = NavigationNodeTypeContext;
    export type Resolution = NavigationNodeResolution;
}
