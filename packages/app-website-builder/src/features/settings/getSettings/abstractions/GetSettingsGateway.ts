import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { IWebsiteBuilderSettings } from "~/features/settings/IWebsiteBuilderSettings.js";

export interface IGetSettingsGateway {
    /**
     * Resolves with the settings, or `undefined` when none are stored yet. Throws `GatewayError`
     * on any failure.
     */
    execute(): Promise<IWebsiteBuilderSettings | undefined>;
}

export const GetSettingsGateway = createAbstraction<IGetSettingsGateway>(
    "WebsiteBuilder/GetSettingsGateway"
);

export namespace GetSettingsGateway {
    export type Interface = IGetSettingsGateway;
    export type Result = IWebsiteBuilderSettings | undefined;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<IWebsiteBuilderSettings | undefined>;
}
