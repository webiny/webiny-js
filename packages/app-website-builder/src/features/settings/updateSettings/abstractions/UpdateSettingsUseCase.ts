import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { IWebsiteBuilderSettings } from "~/features/settings/IWebsiteBuilderSettings.js";

export interface IUpdateSettingsErrors {
    domain: DomainError;
}

type UseCaseError = IUpdateSettingsErrors[keyof IUpdateSettingsErrors];

export interface IUpdateSettingsUseCase {
    execute(settings: IWebsiteBuilderSettings): Promise<Result<void, UseCaseError>>;
}

export const UpdateSettingsUseCase = createAbstraction<IUpdateSettingsUseCase>(
    "WebsiteBuilder/UpdateSettingsUseCase"
);

export namespace UpdateSettingsUseCase {
    export type Interface = IUpdateSettingsUseCase;
    export type Params = IWebsiteBuilderSettings;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}
