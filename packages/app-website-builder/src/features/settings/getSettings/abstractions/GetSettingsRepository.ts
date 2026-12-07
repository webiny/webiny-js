import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { IWebsiteBuilderSettings } from "~/features/settings/IWebsiteBuilderSettings.js";

export interface IGetSettingsRepositoryErrors {
    domain: DomainError;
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
