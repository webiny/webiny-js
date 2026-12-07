import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { AllEcommerceSettings } from "~/features/ecommerce/settings/types.js";

export interface IGetEcommerceSettingsRepositoryErrors {
    domain: DomainError;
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
