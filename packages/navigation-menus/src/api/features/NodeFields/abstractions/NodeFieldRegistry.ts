import { createAbstraction } from "@webiny/feature/api";
import type { NodeFieldDefinition } from "../types.js";
import type { NodeFieldIssue } from "../types.js";

export interface INodeFieldRegistry {
    list(): NodeFieldDefinition[];
    translatableIds(): string[];
    layout(): string[][];
    validate(extensions: Record<string, unknown>): NodeFieldIssue[];
}

export const NodeFieldRegistry = createAbstraction<INodeFieldRegistry>(
    "NavigationMenus/NodeFieldRegistry"
);

export namespace NodeFieldRegistry {
    export type Interface = INodeFieldRegistry;
}
