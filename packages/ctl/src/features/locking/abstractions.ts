import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { ProfileLockedError } from "~/domain/errors.js";

/**
 * A lock across processes, per profile. Refreshing rotates the refresh token, and the server
 * revokes the whole grant when a rotated token is presented again, so two processes must never
 * refresh the same profile at once.
 */
export interface IProfileLock {
    withLock<T>(profile: string, work: () => Promise<T>): Promise<Result<T, ProfileLockedError>>;
}

export const ProfileLock = createAbstraction<IProfileLock>("Ctl/ProfileLock");

export namespace ProfileLock {
    export type Interface = IProfileLock;
}
