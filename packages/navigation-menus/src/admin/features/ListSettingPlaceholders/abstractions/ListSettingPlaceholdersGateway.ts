import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { SettingPlaceholder } from "~/admin/domain/settings/SettingPlaceholder.js";

export interface IListSettingPlaceholdersGateway {
    execute(key: string, context: Record<string, unknown> | null): Promise<SettingPlaceholder[]>;
}

export const ListSettingPlaceholdersGateway = createAbstraction<IListSettingPlaceholdersGateway>(
    "NavigationMenus/ListSettingPlaceholdersGateway"
);

export namespace ListSettingPlaceholdersGateway {
    export type Interface = IListSettingPlaceholdersGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<SettingPlaceholder[]>;
}
