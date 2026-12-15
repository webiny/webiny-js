import { createAbstraction } from "@webiny/feature/api";
import type { FolderReadRule } from "../FolderReadRule.js";

/** An admin user of the current tenant, as the caller listed it (`AdminUser` fits). */
export interface CandidateUser {
    id: string;
    displayName: string;
    // Team ids, as stored on the admin user.
    teams?: string[];
}

export interface CandidateReadParams {
    users: CandidateUser[];
    check: () => Promise<boolean>;
    limit?: number;
    // The folder rule `check` reads; asked whether a user's own folder permissions deny them.
    folderRule?: FolderReadRule;
    /*
     * Whether a team that passes `check` as a `TeamIdentity` may stand for its members. Leave it
     * off for a check that depends on who the user is beyond permissions, such as a CMS model
     * with a `ModelAccessGuard`.
     */
    teamCheck?: boolean;
}

export interface ICandidateReadAccess {
    /**
     * Runs `check` as each admin user of `users` (current tenant, as the caller listed them, R68),
     * with authorization enabled (also inside `withoutAuthorization`), in parallel batches of ten,
     * and returns the ids of the users whose check answered `true`, in `users` order. A check that
     * throws counts as `false` (fail closed). `check` may run concurrently with other users'
     * checks; it must not keep per-call mutable state. With `teamCheck`, no `limit`, the teams flag on,
     * no assumed permissions and the shortcut enabled (`TeamReadShortcut`), each team shared by
     * two or more users is checked once as a `TeamIdentity` (two reads, in the same batches), and
     * its members are readable unless `folderRule.deniesIndividually` says otherwise; the other
     * users are checked one by one. With `limit`, stops once that many readable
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
