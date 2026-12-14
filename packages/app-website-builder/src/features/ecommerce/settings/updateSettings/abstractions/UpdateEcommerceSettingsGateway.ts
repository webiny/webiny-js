import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { AllEcommerceSettings } from "~/features/ecommerce/settings/types.js";

export interface IUpdateEcommerceSettingsGateway {
    /**
     * Throws `GatewayError` on any failure.
     */
    execute(settings: AllEcommerceSettings): Promise<void>;
}

export const UpdateEcommerceSettingsGateway = createAbstraction<IUpdateEcommerceSettingsGateway>(
    "WebsiteBuilder/UpdateEcommerceSettingsGateway"
);

export namespace UpdateEcommerceSettingsGateway {
    export type Interface = IUpdateEcommerceSettingsGateway;
    export type Params = AllEcommerceSettings;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}
