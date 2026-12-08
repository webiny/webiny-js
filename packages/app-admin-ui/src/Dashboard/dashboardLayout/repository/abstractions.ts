import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { DashboardLayoutData } from "../types.js";
import type { DashboardLayoutNotFoundError } from "../errors.js";
import type { DashboardNotAuthenticatedError } from "../errors.js";
import type { DashboardPersistenceError } from "../errors.js";
import type { DashboardValidationError } from "../errors.js";

/**
 * Talks to the API. `get` resolves to `null` when the user never customized their dashboard.
 */
export interface IDashboardLayoutGateway {
    get(): Promise<DashboardLayoutData | null>;
    save(layout: DashboardLayoutData): Promise<DashboardLayoutData>;
}

export const DashboardLayoutGateway =
    createAbstraction<IDashboardLayoutGateway>("DashboardLayoutGateway");

export namespace DashboardLayoutGateway {
    export type Interface = IDashboardLayoutGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
}

export interface IFetchDashboardLayoutRepositoryErrors {
    notFound: DashboardLayoutNotFoundError;
    notAuthenticated: DashboardNotAuthenticatedError;
    persistence: DashboardPersistenceError;
    domain: DomainError;
}

type FetchError =
    IFetchDashboardLayoutRepositoryErrors[keyof IFetchDashboardLayoutRepositoryErrors];

export interface ISaveDashboardLayoutRepositoryErrors {
    notAuthenticated: DashboardNotAuthenticatedError;
    validation: DashboardValidationError;
    persistence: DashboardPersistenceError;
    domain: DomainError;
}

type SaveError = ISaveDashboardLayoutRepositoryErrors[keyof ISaveDashboardLayoutRepositoryErrors];

/**
 * Keeps a copy of each user's layout in localStorage, so the dashboard renders straight away and
 * the API request only confirms or corrects it.
 */
export interface IDashboardLayoutRepository {
    // The cached layout, or `null` if there is none for this user and tenant. Reads localStorage only.
    getCached(userId: string): DashboardLayoutData | null;
    // Fetches the stored layout and refreshes the cache with it. A user who never customized their
    // dashboard fails with `DashboardLayoutNotFoundError`, and their cache is cleared.
    fetch(userId: string): Promise<Result<DashboardLayoutData, FetchError>>;
    save(userId: string, layout: DashboardLayoutData): Promise<Result<void, SaveError>>;
}

export const DashboardLayoutRepository = createAbstraction<IDashboardLayoutRepository>(
    "DashboardLayoutRepository"
);

export namespace DashboardLayoutRepository {
    export type Interface = IDashboardLayoutRepository;
    export type FetchError =
        IFetchDashboardLayoutRepositoryErrors[keyof IFetchDashboardLayoutRepositoryErrors];
    export type SaveError =
        ISaveDashboardLayoutRepositoryErrors[keyof ISaveDashboardLayoutRepositoryErrors];
    export type FetchReturn = Promise<Result<DashboardLayoutData, FetchError>>;
    export type SaveReturn = Promise<Result<void, SaveError>>;
}
