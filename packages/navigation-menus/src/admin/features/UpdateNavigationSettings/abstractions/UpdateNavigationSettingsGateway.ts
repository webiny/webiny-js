import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { UpdateNavigationSettingsResult } from "~/admin/domain/settings/UpdateNavigationSettingsResult.js";

/**
 * The API replaces a whole map: `global` is the new site-wide map, a language's map replaces that
 * language's, and `null` clears it. A key that is left out is kept as stored.
 */
export interface UpdateNavigationSettingsInput {
    hash: string;
    global?: Record<string, unknown> | null;
    languages?: Record<string, Record<string, unknown> | null>;
}

export interface IUpdateNavigationSettingsGateway {
    execute(input: UpdateNavigationSettingsInput): Promise<UpdateNavigationSettingsResult>;
}

export const UpdateNavigationSettingsGateway = createAbstraction<IUpdateNavigationSettingsGateway>(
    "NavigationMenus/UpdateNavigationSettingsGateway"
);

export namespace UpdateNavigationSettingsGateway {
    export type Interface = IUpdateNavigationSettingsGateway;
    export type Params = UpdateNavigationSettingsInput;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<UpdateNavigationSettingsResult>;
}
