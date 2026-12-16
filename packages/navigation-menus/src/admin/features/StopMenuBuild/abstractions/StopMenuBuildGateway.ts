import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";

export interface IStopMenuBuildGateway {
    execute(menuId: string): Promise<boolean>;
}

export const StopMenuBuildGateway = createAbstraction<IStopMenuBuildGateway>(
    "NavigationMenus/StopMenuBuildGateway"
);

export namespace StopMenuBuildGateway {
    export type Interface = IStopMenuBuildGateway;
    export type Params = string;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<boolean>;
}
