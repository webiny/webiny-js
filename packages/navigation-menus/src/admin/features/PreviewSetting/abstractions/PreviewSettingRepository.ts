import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { SettingPreview } from "~/admin/domain/settings/SettingPreview.js";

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
