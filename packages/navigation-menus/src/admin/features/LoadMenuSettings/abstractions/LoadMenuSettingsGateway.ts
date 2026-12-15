import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuSettingsContext } from "~/admin/domain/settings/MenuSettingsContext.js";

export interface ILoadMenuSettingsGateway {
    execute(menuId: string): Promise<MenuSettingsContext>;
}

export const LoadMenuSettingsGateway = createAbstraction<ILoadMenuSettingsGateway>(
    "NavigationMenus/LoadMenuSettingsGateway"
);

export namespace LoadMenuSettingsGateway {
    export type Interface = ILoadMenuSettingsGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuSettingsContext>;
}
