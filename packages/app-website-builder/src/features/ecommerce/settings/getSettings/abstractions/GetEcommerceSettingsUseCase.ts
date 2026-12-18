import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { AllEcommerceSettings } from "~/features/ecommerce/settings/types.js";

/**
 * The errors reading the integrations settings can fail with. Extensions add their own with a
 * module augmentation of this interface. Settings that were never saved are not an error: they
 * come back empty.
 */
export interface IGetEcommerceSettingsErrors {
    domain: DomainError;
}

type UseCaseError = IGetEcommerceSettingsErrors[keyof IGetEcommerceSettingsErrors];

export interface IGetEcommerceSettingsUseCase {
    execute(): Promise<Result<AllEcommerceSettings, UseCaseError>>;
}

export const GetEcommerceSettingsUseCase = createAbstraction<IGetEcommerceSettingsUseCase>(
    "WebsiteBuilder/GetEcommerceSettingsUseCase"
);

export namespace GetEcommerceSettingsUseCase {
    export type Interface = IGetEcommerceSettingsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<AllEcommerceSettings, UseCaseError>>;
}
