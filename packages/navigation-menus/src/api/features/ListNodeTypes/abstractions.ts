import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationOverridableSetting } from "~/api/contracts/index.js";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";

export interface NodeTypeInfo {
    type: string;
    label: string;
    group: string | null;
    languageAware: boolean;
    expands: boolean;
    overridableSettings: NavigationOverridableSetting[];
}

type IListNodeTypesError = NavigationMenuNotAuthorizedError;

export interface IListNodeTypesUseCase {
    execute(): Promise<Result<NodeTypeInfo[], IListNodeTypesError>>;
}

export const ListNodeTypesUseCase = createAbstraction<IListNodeTypesUseCase>(
    "NavigationMenus/ListNodeTypesUseCase"
);

export namespace ListNodeTypesUseCase {
    export type Interface = IListNodeTypesUseCase;
    export type Output = NodeTypeInfo[];
    export type Error = IListNodeTypesError;
}
