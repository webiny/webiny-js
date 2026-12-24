import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";

export interface IGetMenuBuildStatusGateway {
    execute(menuId: string): Promise<MenuBuildStatus | null>;
}

export const GetMenuBuildStatusGateway = createAbstraction<IGetMenuBuildStatusGateway>(
    "NavigationMenus/GetMenuBuildStatusGateway"
);

export namespace GetMenuBuildStatusGateway {
    export type Interface = IGetMenuBuildStatusGateway;
    export type Params = string;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuBuildStatus | null>;
}
