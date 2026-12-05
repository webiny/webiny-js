import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { AllEcommerceSettings } from "~/features/ecommerce/settings/types.js";

/**
 * The errors saving the integrations settings can fail with. Extensions add their own with a
 * module augmentation of this interface.
 */
export interface IUpdateEcommerceSettingsErrors {
    gateway: GatewayError;
}

type UseCaseError = IUpdateEcommerceSettingsErrors[keyof IUpdateEcommerceSettingsErrors];

export interface IUpdateEcommerceSettingsUseCase {
    execute(settings: AllEcommerceSettings): Promise<Result<void, UseCaseError>>;
}

export const UpdateEcommerceSettingsUseCase = createAbstraction<IUpdateEcommerceSettingsUseCase>(
    "WebsiteBuilder/UpdateEcommerceSettingsUseCase"
);

export namespace UpdateEcommerceSettingsUseCase {
    export type Interface = IUpdateEcommerceSettingsUseCase;
    export type Params = AllEcommerceSettings;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}
