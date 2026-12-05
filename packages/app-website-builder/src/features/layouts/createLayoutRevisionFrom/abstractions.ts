import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { LayoutNotAuthorizedError, LayoutNotFoundError } from "~/domain/Layout/errors.js";
import type { Layout } from "../shared/abstractions.js";

/**
 * The errors creating a layout revision can fail with. An error the API returns arrives as a `GatewayError` with
 * its code: `result.error.is(code)` recognizes it. An extension adds its own error class here with a
 * module augmentation.
 */
export interface ICreateLayoutRevisionFromErrors {
    notFound: LayoutNotFoundError;
    notAuthorized: LayoutNotAuthorizedError;
    gateway: GatewayError;
}

type UseCaseError = ICreateLayoutRevisionFromErrors[keyof ICreateLayoutRevisionFromErrors];

export interface ICreateLayoutRevisionFromUseCase {
    // Create a new draft revision from a revision.
    execute(id: string): Promise<Result<Layout, UseCaseError>>;
}

export const CreateLayoutRevisionFromUseCase = createAbstraction<ICreateLayoutRevisionFromUseCase>(
    "WebsiteBuilder/CreateLayoutRevisionFromUseCase"
);

export namespace CreateLayoutRevisionFromUseCase {
    export type Interface = ICreateLayoutRevisionFromUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Layout, UseCaseError>>;
}
