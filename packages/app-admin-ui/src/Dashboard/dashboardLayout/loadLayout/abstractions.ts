import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { DashboardLayoutData } from "../types.js";
import type { DashboardLayoutNotFoundError } from "../errors.js";
import type { DashboardNotAuthenticatedError } from "../errors.js";
import type { DashboardPersistenceError } from "../errors.js";

/*
 * Returns the cached layout without a request, so the dashboard can render it straight away. It
 * only reads localStorage and can't fail, so it stays synchronous; `null` means nothing is cached.
 */
export interface IGetCachedDashboardLayoutUseCase {
    execute(userId: string): DashboardLayoutData | null;
}

export const GetCachedDashboardLayoutUseCase = createAbstraction<IGetCachedDashboardLayoutUseCase>(
    "GetCachedDashboardLayoutUseCase"
);

export namespace GetCachedDashboardLayoutUseCase {
    export type Interface = IGetCachedDashboardLayoutUseCase;
}

/*
 * Fetches the stored layout from the API. A user who never customized their dashboard fails with
 * `DashboardLayoutNotFoundError`.
 */
export interface IFetchDashboardLayoutErrors {
    notFound: DashboardLayoutNotFoundError;
    notAuthenticated: DashboardNotAuthenticatedError;
    persistence: DashboardPersistenceError;
    domain: DomainError;
}

type FetchError = IFetchDashboardLayoutErrors[keyof IFetchDashboardLayoutErrors];

export interface IFetchDashboardLayoutUseCase {
    execute(userId: string): Promise<Result<DashboardLayoutData, FetchError>>;
}

export const FetchDashboardLayoutUseCase = createAbstraction<IFetchDashboardLayoutUseCase>(
    "FetchDashboardLayoutUseCase"
);

export namespace FetchDashboardLayoutUseCase {
    export type Interface = IFetchDashboardLayoutUseCase;
    export type Error = FetchError;
    export type Return = Promise<Result<DashboardLayoutData, FetchError>>;
}
