import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { IWebsiteBuilderSettings } from "~/features/settings/IWebsiteBuilderSettings.js";

export interface IUpdateSettingsRepositoryErrors {
    gateway: GatewayError;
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
