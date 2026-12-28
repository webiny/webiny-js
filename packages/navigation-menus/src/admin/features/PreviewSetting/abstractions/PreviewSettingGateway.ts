import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { SettingPreview } from "~/admin/domain/settings/SettingPreview.js";

export interface IPreviewSettingGateway {
    execute(key: string, value: string, context: Record<string, unknown>): Promise<SettingPreview>;
}

export const PreviewSettingGateway = createAbstraction<IPreviewSettingGateway>(
    "NavigationMenus/PreviewSettingGateway"
);

export namespace PreviewSettingGateway {
    export type Interface = IPreviewSettingGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<SettingPreview>;
}
