import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { SettingPreview } from "~/admin/domain/settings/SettingPreview.js";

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
