import { createAbstraction } from "@webiny/feature/api";

/** An admin user of the current tenant, as the caller listed it (`AdminUser` fits). */
export interface CandidateUser {
    id: string;
    displayName: string;
}

export interface CandidateReadParams {
    users: CandidateUser[];
    check: () => Promise<boolean>;
    limit?: number;
}

export interface ICandidateReadAccess {
    /**
     * Runs `check` as each admin user of `users` (current tenant, as the caller listed them, R68),
     * with authorization enabled (also inside `withoutAuthorization`), in parallel batches of ten,
     * and returns the ids of the users whose check answered `true`, in `users` order. A check that
     * throws counts as `false` (fail closed). `check` may run concurrently with other users'
     * checks; it must not keep per-call mutable state. With `limit`, stops once that many readable
     * users are found. The caller vouches that `users` are admin users of the current tenant: it
     * passes users it listed with `ListUsersUseCase`, so nothing is looked up here. Read CMS
     * models before calling, as the current identity (A19).
     */
    filterReadable(params: CandidateReadParams): Promise<string[]>;
}

/**
 * A building block for the target adapters' `ReviewTargetReadAccess.filterReadableUsers` (R48,
 * R67): one boolean read check per candidate, in parallel batches, nothing else. Not a general "run as" primitive and
 * not called by the api-workflows use cases (D132).
 */
export const CandidateReadAccess = createAbstraction<ICandidateReadAccess>("CandidateReadAccess");

export namespace CandidateReadAccess {
    export type Interface = ICandidateReadAccess;
    export type User = CandidateUser;
    export type ReadParams = CandidateReadParams;
}
