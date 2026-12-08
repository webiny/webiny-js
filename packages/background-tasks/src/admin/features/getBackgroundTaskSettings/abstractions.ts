import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { BackgroundTaskNotAuthorizedError } from "~/admin/domain/errors.js";
import type { BackgroundTaskSettings } from "~/admin/shared/types.js";

// Use Case

export interface IGetBackgroundTaskSettingsErrors {
    notAuthorized: BackgroundTaskNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IGetBackgroundTaskSettingsErrors[keyof IGetBackgroundTaskSettingsErrors];

export interface IGetBackgroundTaskSettingsUseCase {
    execute(): Promise<Result<BackgroundTaskSettings, UseCaseError>>;
}

export const GetBackgroundTaskSettingsUseCase =
    createAbstraction<IGetBackgroundTaskSettingsUseCase>("GetBackgroundTaskSettingsUseCase");

export namespace GetBackgroundTaskSettingsUseCase {
    export type Interface = IGetBackgroundTaskSettingsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<BackgroundTaskSettings, UseCaseError>>;
}

// Gateway

export interface IGetBackgroundTaskSettingsGateway {
    execute(): Promise<BackgroundTaskSettings>;
}

export const GetBackgroundTaskSettingsGateway =
    createAbstraction<IGetBackgroundTaskSettingsGateway>("GetBackgroundTaskSettingsGateway");

export namespace GetBackgroundTaskSettingsGateway {
    export type Interface = IGetBackgroundTaskSettingsGateway;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<BackgroundTaskSettings>;
}
