import { createAbstraction } from "@webiny/feature/api";
import type { INodeFieldsBuilder } from "../types.js";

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
