import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { AllEcommerceSettings } from "~/features/ecommerce/settings/types.js";

export interface IUpdateEcommerceSettingsRepositoryErrors {
    gateway: GatewayError;
}

type RepositoryError =
    IUpdateEcommerceSettingsRepositoryErrors[keyof IUpdateEcommerceSettingsRepositoryErrors];

export interface IUpdateEcommerceSettingsRepository {
    execute(settings: AllEcommerceSettings): Promise<Result<void, RepositoryError>>;
}

export const UpdateEcommerceSettingsRepository =
    createAbstraction<IUpdateEcommerceSettingsRepository>(
        "WebsiteBuilder/UpdateEcommerceSettingsRepository"
    );

export namespace UpdateEcommerceSettingsRepository {
    export type Interface = IUpdateEcommerceSettingsRepository;
    export type Params = AllEcommerceSettings;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}
