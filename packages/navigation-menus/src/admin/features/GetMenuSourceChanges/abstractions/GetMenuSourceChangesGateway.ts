import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuSourceChange } from "~/admin/domain/MenuSourceChange.js";

export interface IGetMenuSourceChangesGateway {
    execute(menuId: string): Promise<MenuSourceChange[]>;
}

export const GetMenuSourceChangesGateway = createAbstraction<IGetMenuSourceChangesGateway>(
    "NavigationMenus/GetMenuSourceChangesGateway"
);

export namespace GetMenuSourceChangesGateway {
    export type Interface = IGetMenuSourceChangesGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuSourceChange[]>;
}
