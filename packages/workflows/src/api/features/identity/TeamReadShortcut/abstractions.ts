import { createAbstraction } from "@webiny/feature/api";

export interface ITeamReadShortcut {
    // Whether `CandidateReadAccess` may check a team once, as a `TeamIdentity`, instead of each member.
    isEnabled(): boolean;
}

/*
 * The shortcut assumes a user's permissions come from `RolesTeamsAuthorizer` and
 * `GetPermissionsFromIdentity`, narrowed only by `AssumedPermissions`, and that a team's roles
 * are part of every member's permissions. A project that registers its own `Authorizer` or
 * `PermissionsProcessor` ahead of those (`registerInstance`, or a parent container) breaks that
 * assumption: register an implementation of this abstraction that returns `false` with
 * `registerInstance` to check every member as themselves.
 */
export const TeamReadShortcut = createAbstraction<ITeamReadShortcut>("Workflows/TeamReadShortcut");

export namespace TeamReadShortcut {
    export type Interface = ITeamReadShortcut;
}
