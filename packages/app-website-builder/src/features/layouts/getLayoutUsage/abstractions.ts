import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { LayoutNotAuthorizedError } from "~/domain/Layout/errors.js";
import type { LayoutNotFoundError } from "~/domain/Layout/errors.js";
import type { LayoutUsage } from "../shared/abstractions.js";

/**
 * The errors loading what uses a layout can fail with. An error the API returns arrives as a `DomainError` with
 * its code: `result.error.is(code)` recognizes it. An extension adds its own error class here with a
 * module augmentation.
 */
export interface IGetLayoutUsageErrors {
    notFound: LayoutNotFoundError;
    notAuthorized: LayoutNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IGetLayoutUsageErrors[keyof IGetLayoutUsageErrors];

export interface IGetLayoutUsageUseCase {
    // What renders with a layout revision: pages, the default layout setting, and CMS models naming its slug.
    execute(id: string): Promise<Result<LayoutUsage, UseCaseError>>;
}

export const GetLayoutUsageUseCase = createAbstraction<IGetLayoutUsageUseCase>(
    "WebsiteBuilder/GetLayoutUsageUseCase"
);

export namespace GetLayoutUsageUseCase {
    export type Interface = IGetLayoutUsageUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<LayoutUsage, UseCaseError>>;
}
