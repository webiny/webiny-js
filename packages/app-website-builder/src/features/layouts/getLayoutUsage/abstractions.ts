import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { LayoutNotAuthorizedError, LayoutNotFoundError } from "~/domain/Layout/errors.js";
import type { LayoutUsage } from "../shared/abstractions.js";

/**
 * The errors loading what uses a layout can fail with. An error the API returns arrives as a `GatewayError` with
 * its code: `result.error.is(code)` recognizes it. An extension adds its own error class here with a
 * module augmentation.
 */
export interface IGetLayoutUsageErrors {
    notFound: LayoutNotFoundError;
    notAuthorized: LayoutNotAuthorizedError;
    gateway: GatewayError;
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
