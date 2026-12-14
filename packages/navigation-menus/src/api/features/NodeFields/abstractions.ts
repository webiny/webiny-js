import { createAbstraction } from "@webiny/feature/api";
import type { INodeFieldsBuilder } from "./types.js";
import type { NodeFieldDefinition } from "./types.js";
import type { NodeFieldIssue } from "./types.js";

export interface INavigationMenuNodeExtension {
    execute(fields: INodeFieldsBuilder): void;
}

export const NavigationMenuNodeExtension = createAbstraction<INavigationMenuNodeExtension>(
    "NavigationMenus/NodeExtension"
);

export namespace NavigationMenuNodeExtension {
    export type Interface = INavigationMenuNodeExtension;
    export type Fields = INodeFieldsBuilder;
}

export interface INodeFieldRegistry {
    list(): NodeFieldDefinition[];
    layout(): string[][];
    validate(extensions: Record<string, unknown>): NodeFieldIssue[];
}

export const NodeFieldRegistry = createAbstraction<INodeFieldRegistry>(
    "NavigationMenus/NodeFieldRegistry"
);

export namespace NodeFieldRegistry {
    export type Interface = INodeFieldRegistry;
}
