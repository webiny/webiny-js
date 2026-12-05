import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { AllEcommerceSettings } from "~/features/ecommerce/settings/types.js";

export interface IGetEcommerceSettingsRepositoryErrors {
    gateway: GatewayError;
}

type RepositoryError =
    IGetEcommerceSettingsRepositoryErrors[keyof IGetEcommerceSettingsRepositoryErrors];

export interface IGetEcommerceSettingsRepository {
    execute(): Promise<Result<AllEcommerceSettings, RepositoryError>>;
}

export const GetEcommerceSettingsRepository = createAbstraction<IGetEcommerceSettingsRepository>(
    "WebsiteBuilder/GetEcommerceSettingsRepository"
);

export namespace GetEcommerceSettingsRepository {
    export type Interface = IGetEcommerceSettingsRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<AllEcommerceSettings, RepositoryError>>;
}
