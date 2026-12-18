import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { IWebsiteBuilderSettings } from "~/features/settings/IWebsiteBuilderSettings.js";

export interface IGetSettingsErrors {
    domain: DomainError;
}

type UseCaseError = IGetSettingsErrors[keyof IGetSettingsErrors];

export interface IGetSettingsUseCase {
    execute(): Promise<Result<IWebsiteBuilderSettings, UseCaseError>>;
}

export const GetSettingsUseCase = createAbstraction<IGetSettingsUseCase>(
    "WebsiteBuilder/GetSettingsUseCase"
);

export namespace GetSettingsUseCase {
    export type Interface = IGetSettingsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<IWebsiteBuilderSettings, UseCaseError>>;
}
