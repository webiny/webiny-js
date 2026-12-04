import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type {
    LayoutNotAuthorizedError,
    LayoutNotFoundError,
    LayoutSlugTakenError,
    LayoutValidationError
} from "~/domain/Layout/errors.js";
import type { CreateLayoutData, Layout } from "../shared/abstractions.js";

/**
 * The errors creating a layout can fail with. An error the API returns arrives as a `GatewayError` with
 * its code: `result.error.is(code)` recognizes it. An extension adds its own error class here with a
 * module augmentation.
 */
export interface ICreateLayoutErrors {
    notFound: LayoutNotFoundError;
    notAuthorized: LayoutNotAuthorizedError;
    // Raised by the use case itself for an empty title, and by the API.
    validation: LayoutValidationError;
    slugTaken: LayoutSlugTakenError;
    gateway: GatewayError;
}

type UseCaseError = ICreateLayoutErrors[keyof ICreateLayoutErrors];

export interface ICreateLayoutUseCase {
    // Create a source layout. Fails with `LayoutValidationError` if the title is empty.
    execute(data: CreateLayoutData): Promise<Result<Layout, UseCaseError>>;
}

export const CreateLayoutUseCase = createAbstraction<ICreateLayoutUseCase>(
    "WebsiteBuilder/CreateLayoutUseCase"
);

export namespace CreateLayoutUseCase {
    export type Interface = ICreateLayoutUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Layout, UseCaseError>>;
}
