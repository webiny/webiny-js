import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationSettingsFieldPreview } from "~/api/contracts/index.js";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";

export interface PreviewSettingInput {
    key: string;
    value: string;
    context?: unknown;
}

/** A throw from the field's `preview` is returned as the error. */
type IPreviewSettingError = NavigationMenuNotAuthorizedError | NavigationMenuNotFoundError | Error;

export interface IPreviewSettingUseCase {
    /** A value failing the field's schema is an `invalidTemplate` preview, not an error. */
    execute(
        input: PreviewSettingInput
    ): Promise<Result<NavigationSettingsFieldPreview, IPreviewSettingError>>;
}

export const PreviewSettingUseCase = createAbstraction<IPreviewSettingUseCase>(
    "NavigationMenus/PreviewSettingUseCase"
);

export namespace PreviewSettingUseCase {
    export type Interface = IPreviewSettingUseCase;
    export type Input = PreviewSettingInput;
    export type Output = NavigationSettingsFieldPreview;
    export type Error = IPreviewSettingError;
}
