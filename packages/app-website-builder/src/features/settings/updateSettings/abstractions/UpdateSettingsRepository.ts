import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { IWebsiteBuilderSettings } from "~/features/settings/IWebsiteBuilderSettings.js";

export interface IUpdateSettingsRepositoryErrors {
    domain: DomainError;
}

type RepositoryError = IUpdateSettingsRepositoryErrors[keyof IUpdateSettingsRepositoryErrors];

export interface IUpdateSettingsRepository {
    execute(settings: IWebsiteBuilderSettings): Promise<Result<void, RepositoryError>>;
}

export const UpdateSettingsRepository = createAbstraction<IUpdateSettingsRepository>(
    "WebsiteBuilder/UpdateSettingsRepository"
);

export namespace UpdateSettingsRepository {
    export type Interface = IUpdateSettingsRepository;
    export type Params = IWebsiteBuilderSettings;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}
