import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { BackgroundTaskNotAuthorizedError } from "~/admin/domain/errors.js";
import type { BackgroundTaskValidationError } from "~/admin/domain/errors.js";
import type { BackgroundTaskSettings } from "~/admin/shared/types.js";

export interface UpdateBackgroundTaskSettingsInput {
    retentionDays?: number;
}

// Use Case

export interface IUpdateBackgroundTaskSettingsErrors {
    validation: BackgroundTaskValidationError;
    notAuthorized: BackgroundTaskNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IUpdateBackgroundTaskSettingsErrors[keyof IUpdateBackgroundTaskSettingsErrors];

export interface IUpdateBackgroundTaskSettingsUseCase {
    execute(
        input: UpdateBackgroundTaskSettingsInput
    ): Promise<Result<BackgroundTaskSettings, UseCaseError>>;
}

export const UpdateBackgroundTaskSettingsUseCase =
    createAbstraction<IUpdateBackgroundTaskSettingsUseCase>("UpdateBackgroundTaskSettingsUseCase");

export namespace UpdateBackgroundTaskSettingsUseCase {
    export type Interface = IUpdateBackgroundTaskSettingsUseCase;
    export type Params = UpdateBackgroundTaskSettingsInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<BackgroundTaskSettings, UseCaseError>>;
}

// Gateway

export interface IUpdateBackgroundTaskSettingsGateway {
    execute(input: UpdateBackgroundTaskSettingsInput): Promise<BackgroundTaskSettings>;
}

export const UpdateBackgroundTaskSettingsGateway =
    createAbstraction<IUpdateBackgroundTaskSettingsGateway>("UpdateBackgroundTaskSettingsGateway");

export namespace UpdateBackgroundTaskSettingsGateway {
    export type Interface = IUpdateBackgroundTaskSettingsGateway;
    export type Params = UpdateBackgroundTaskSettingsInput;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<BackgroundTaskSettings>;
}
