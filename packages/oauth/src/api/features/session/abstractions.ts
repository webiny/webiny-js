import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthNotAuthenticatedError } from "~/api/domain/errors.js";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";

export interface CurrentSessionTenant {
    id: string;
    name: string;
}

export interface CurrentSession {
    identity: {
        id: string;
        displayName: string;
        email: string | null;
    };
    // The tenant the request runs in.
    tenant: CurrentSessionTenant;
    /*
     * Every tenant the session can be used in: with a Webiny access token, the tenants its grant
     * covers that are still usable; otherwise just the request's tenant.
     */
    tenants: CurrentSessionTenant[];
    // The client acting for the user, when the request carries a Webiny access token.
    client: {
        id: string;
        name: string;
    } | null;
    grant: {
        id: string;
        // ISO 8601.
        createdAt: string;
        // ISO 8601: when the user has to sign in through Admin again.
        expiresAt: string;
    } | null;
}

type GetCurrentSessionError = OAuthNotAuthenticatedError | OAuthPersistenceError;

/**
 * Who the request is from and in which tenant: what a client shows as "who am I". With a Webiny
 * access token it also names the client, every tenant its grant covers and when the grant ends.
 */
export interface IGetCurrentSessionUseCase {
    execute(): Promise<Result<CurrentSession, GetCurrentSessionError>>;
}

export const GetCurrentSessionUseCase = createAbstraction<IGetCurrentSessionUseCase>(
    "OAuth/GetCurrentSessionUseCase"
);

export namespace GetCurrentSessionUseCase {
    export type Interface = IGetCurrentSessionUseCase;
    export type Error = GetCurrentSessionError;
    export type Session = CurrentSession;
}
