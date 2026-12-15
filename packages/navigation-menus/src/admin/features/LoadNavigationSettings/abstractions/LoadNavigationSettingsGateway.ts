import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { NavigationSettingsState } from "~/admin/domain/settings/NavigationSettingsState.js";

export interface ILoadNavigationSettingsGateway {
    execute(): Promise<NavigationSettingsState>;
}

export const LoadNavigationSettingsGateway = createAbstraction<ILoadNavigationSettingsGateway>(
    "NavigationMenus/LoadNavigationSettingsGateway"
);

export namespace LoadNavigationSettingsGateway {
    export type Interface = ILoadNavigationSettingsGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<NavigationSettingsState>;
}
