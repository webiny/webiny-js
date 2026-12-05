import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { IWebsiteBuilderSettings } from "~/features/settings/IWebsiteBuilderSettings.js";

export interface IGetSettingsRepositoryErrors {
    gateway: GatewayError;
}

type RepositoryError = IGetSettingsRepositoryErrors[keyof IGetSettingsRepositoryErrors];

export interface IGetSettingsRepository {
    /**
     * Settings that were never saved are not an error: the repository returns the defaults.
     */
    execute(): Promise<Result<IWebsiteBuilderSettings, RepositoryError>>;
}

export const GetSettingsRepository = createAbstraction<IGetSettingsRepository>(
    "WebsiteBuilder/GetSettingsRepository"
);

export namespace GetSettingsRepository {
    export type Interface = IGetSettingsRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<IWebsiteBuilderSettings, RepositoryError>>;
}
