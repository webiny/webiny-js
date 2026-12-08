import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { LayoutNotAuthorizedError } from "~/domain/Layout/errors.js";
import type { LayoutNotFoundError } from "~/domain/Layout/errors.js";
import type { LayoutSettings } from "../shared/abstractions.js";

/**
 * The errors loading the layout settings can fail with. An error the API returns arrives as a `DomainError` with
 * its code: `result.error.is(code)` recognizes it. An extension adds its own error class here with a
 * module augmentation.
 */
export interface IGetLayoutSettingsErrors {
    notFound: LayoutNotFoundError;
    notAuthorized: LayoutNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IGetLayoutSettingsErrors[keyof IGetLayoutSettingsErrors];

export interface IGetLayoutSettingsUseCase {
    // Load the layout settings (the default layout). They're also kept in the repository's observable `settings`.
    execute(): Promise<Result<LayoutSettings, UseCaseError>>;
}

export const GetLayoutSettingsUseCase = createAbstraction<IGetLayoutSettingsUseCase>(
    "WebsiteBuilder/GetLayoutSettingsUseCase"
);

export namespace GetLayoutSettingsUseCase {
    export type Interface = IGetLayoutSettingsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<LayoutSettings, UseCaseError>>;
}
