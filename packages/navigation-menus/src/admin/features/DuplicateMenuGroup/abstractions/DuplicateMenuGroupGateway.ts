import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";

export interface DuplicateMenuGroupInput {
    menuId: string;
    slug: string;
    title: string;
}

export interface IDuplicateMenuGroupGateway {
    execute(input: DuplicateMenuGroupInput): Promise<MenuGroupData>;
}

export const DuplicateMenuGroupGateway = createAbstraction<IDuplicateMenuGroupGateway>(
    "NavigationMenus/DuplicateMenuGroupGateway"
);

export namespace DuplicateMenuGroupGateway {
    export type Interface = IDuplicateMenuGroupGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuGroupData>;
}
