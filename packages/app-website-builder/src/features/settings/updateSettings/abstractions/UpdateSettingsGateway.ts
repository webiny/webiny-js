import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { IWebsiteBuilderSettings } from "~/features/settings/IWebsiteBuilderSettings.js";

export interface IUpdateSettingsGateway {
    /**
     * Throws `GatewayError` on any failure.
     */
    execute(settings: IWebsiteBuilderSettings): Promise<void>;
}

export const UpdateSettingsGateway = createAbstraction<IUpdateSettingsGateway>(
    "WebsiteBuilder/UpdateSettingsGateway"
);

export namespace UpdateSettingsGateway {
    export type Interface = IUpdateSettingsGateway;
    export type Params = IWebsiteBuilderSettings;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}
