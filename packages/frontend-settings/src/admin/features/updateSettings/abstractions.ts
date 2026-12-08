import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { FrontendSettingsNotAuthorizedError } from "~/admin/domain/errors.js";
import type { InvalidFrontendDomainError } from "~/admin/domain/errors.js";

export type FrontendSettingsInput = {
    domain: string;
};

// Use Case

export interface IUpdateFrontendSettingsErrors {
    invalidDomain: InvalidFrontendDomainError;
    notAuthorized: FrontendSettingsNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IUpdateFrontendSettingsErrors[keyof IUpdateFrontendSettingsErrors];

export interface IUpdateFrontendSettingsUseCase {
    execute(data: FrontendSettingsInput): Promise<Result<boolean, UseCaseError>>;
}

export const UpdateFrontendSettingsUseCase = createAbstraction<IUpdateFrontendSettingsUseCase>(
    "FrontendSettings/Admin/UpdateSettingsUseCase"
);

export namespace UpdateFrontendSettingsUseCase {
    export type Interface = IUpdateFrontendSettingsUseCase;
    export type Params = FrontendSettingsInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<boolean, UseCaseError>>;
}

// Repository

export interface IUpdateFrontendSettingsRepositoryErrors {
    invalidDomain: InvalidFrontendDomainError;
    notAuthorized: FrontendSettingsNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError =
    IUpdateFrontendSettingsRepositoryErrors[keyof IUpdateFrontendSettingsRepositoryErrors];

export interface IUpdateFrontendSettingsRepository {
    execute(data: FrontendSettingsInput): Promise<Result<boolean, RepositoryError>>;
}

export const UpdateFrontendSettingsRepository =
    createAbstraction<IUpdateFrontendSettingsRepository>(
        "FrontendSettings/Admin/UpdateSettingsRepository"
    );

export namespace UpdateFrontendSettingsRepository {
    export type Interface = IUpdateFrontendSettingsRepository;
    export type Params = FrontendSettingsInput;
    export type Error = RepositoryError;
    export type Return = Promise<Result<boolean, RepositoryError>>;
}

// Gateway

export interface IUpdateFrontendSettingsGateway {
    execute(data: FrontendSettingsInput): Promise<boolean>;
}

export const UpdateFrontendSettingsGateway = createAbstraction<IUpdateFrontendSettingsGateway>(
    "FrontendSettings/Admin/UpdateSettingsGateway"
);

export namespace UpdateFrontendSettingsGateway {
    export type Interface = IUpdateFrontendSettingsGateway;
    export type Params = FrontendSettingsInput;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<boolean>;
}
