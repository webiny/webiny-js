import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { AllEcommerceSettings } from "~/features/ecommerce/settings/types.js";

export interface IGetEcommerceSettingsGateway {
    /**
     * Resolves with the saved settings (empty when none were saved). Throws `GatewayError` on any
     * failure.
     */
    execute(): Promise<AllEcommerceSettings>;
}

export const GetEcommerceSettingsGateway = createAbstraction<IGetEcommerceSettingsGateway>(
    "WebsiteBuilder/GetEcommerceSettingsGateway"
);

export namespace GetEcommerceSettingsGateway {
    export type Interface = IGetEcommerceSettingsGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<AllEcommerceSettings>;
}
