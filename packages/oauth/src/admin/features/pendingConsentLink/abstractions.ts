import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { PendingConsentLinkNotFoundError } from "~/admin/domain/errors.js";
import type { PendingConsentLink } from "~/admin/domain/PendingConsentLink.js";

// Gateway

/**
 * Where the pending link waits through the sign-in: the tab's session storage, so it survives
 * the IdP's redirects but not the tab, and never reaches another tab.
 */
export interface IPendingConsentLinkGateway {
    read(): string | null;
    write(value: string): void;
    remove(): void;
}

export const PendingConsentLinkGateway = createAbstraction<IPendingConsentLinkGateway>(
    "OAuth/PendingConsentLinkGateway"
);

export namespace PendingConsentLinkGateway {
    export type Interface = IPendingConsentLinkGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
}

// Repository

export interface IPendingConsentLinkRepositoryErrors {
    notFound: PendingConsentLinkNotFoundError;
    domain: DomainError;
}

type RepositoryError =
    IPendingConsentLinkRepositoryErrors[keyof IPendingConsentLinkRepositoryErrors];

export interface IPendingConsentLinkRepository {
    save(link: PendingConsentLink): Result<void, DomainError>;
    // Fails with NotFound when nothing is kept, or what is kept has expired.
    load(now: number): Result<PendingConsentLink, RepositoryError>;
    remove(): Result<void, DomainError>;
}

export const PendingConsentLinkRepository = createAbstraction<IPendingConsentLinkRepository>(
    "OAuth/PendingConsentLinkRepository"
);

export namespace PendingConsentLinkRepository {
    export type Interface = IPendingConsentLinkRepository;
    export type Error = RepositoryError;
}

// Keep

export interface IKeepPendingConsentLinkErrors {
    domain: DomainError;
}

type KeepError = IKeepPendingConsentLinkErrors[keyof IKeepPendingConsentLinkErrors];

/**
 * Runs when Admin loads, before the person signs in. When Admin was opened on a consent link,
 * keeps it for after the sign-in; anywhere else it keeps what it has, because that is where an
 * IdP's redirect lands.
 */
export interface IKeepPendingConsentLinkUseCase {
    execute(): Promise<Result<void, KeepError>>;
}

export const KeepPendingConsentLinkUseCase = createAbstraction<IKeepPendingConsentLinkUseCase>(
    "OAuth/KeepPendingConsentLinkUseCase"
);

export namespace KeepPendingConsentLinkUseCase {
    export type Interface = IKeepPendingConsentLinkUseCase;
    export type Error = KeepError;
    export type Return = Promise<Result<void, KeepError>>;
}

// Restore

export interface IRestorePendingConsentLinkErrors {
    domain: DomainError;
}

type RestoreError = IRestorePendingConsentLinkErrors[keyof IRestorePendingConsentLinkErrors];

/**
 * Runs once the person is signed in. Opens the kept consent link, unless Admin is already on it,
 * and forgets it either way.
 */
export interface IRestorePendingConsentLinkUseCase {
    execute(): Promise<Result<void, RestoreError>>;
}

export const RestorePendingConsentLinkUseCase =
    createAbstraction<IRestorePendingConsentLinkUseCase>("OAuth/RestorePendingConsentLinkUseCase");

export namespace RestorePendingConsentLinkUseCase {
    export type Interface = IRestorePendingConsentLinkUseCase;
    export type Error = RestoreError;
    export type Return = Promise<Result<void, RestoreError>>;
}
