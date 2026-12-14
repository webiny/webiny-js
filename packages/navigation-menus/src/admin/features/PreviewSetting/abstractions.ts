import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { SettingPreview } from "~/admin/domain/settings/SettingPreview.js";

export interface IPreviewSettingGateway {
    execute(key: string, value: string, context: Record<string, unknown>): Promise<SettingPreview>;
}

export const PreviewSettingGateway = createAbstraction<IPreviewSettingGateway>(
    "NavigationMenus/PreviewSettingGateway"
);

export namespace PreviewSettingGateway {
    export type Interface = IPreviewSettingGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<SettingPreview>;
}

export interface IPreviewSettingRepositoryErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IPreviewSettingRepositoryErrors[keyof IPreviewSettingRepositoryErrors];

export interface IPreviewSettingRepository {
    execute(
        key: string,
        value: string,
        context: Record<string, unknown>
    ): Promise<Result<SettingPreview, RepositoryError>>;
}

export const PreviewSettingRepository = createAbstraction<IPreviewSettingRepository>(
    "NavigationMenus/PreviewSettingRepository"
);

export namespace PreviewSettingRepository {
    export type Interface = IPreviewSettingRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<SettingPreview, RepositoryError>>;
}

export interface IPreviewSettingErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IPreviewSettingErrors[keyof IPreviewSettingErrors];

export interface IPreviewSettingUseCase {
    execute(
        key: string,
        value: string,
        context: Record<string, unknown>
    ): Promise<Result<SettingPreview, UseCaseError>>;
}

export const PreviewSettingUseCase = createAbstraction<IPreviewSettingUseCase>(
    "NavigationMenus/PreviewSettingUseCase"
);

export namespace PreviewSettingUseCase {
    export type Interface = IPreviewSettingUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<SettingPreview, UseCaseError>>;
}
