import type { AppFolder } from "~/admin/editor/domain/types.js";
import type { WorkflowTeamSummary } from "~/admin/editor/domain/types.js";
import type { WorkflowUserSummary } from "~/admin/editor/domain/types.js";
import type { ReferenceKind } from "./ReferenceLabel.js";
import type { ReferenceLabel } from "./ReferenceLabel.js";
import type { ReferenceState } from "./ReferenceLabel.js";
import type { RuleReferenceIds } from "./RuleReferenceIds.js";

const UNKNOWN_ITEM = "Unknown item";
const RESTRICTED_FOLDER = "Restricted folder";

const DELETED_LABELS: Record<ReferenceKind, string> = {
    user: "Deleted user",
    team: "Deleted team",
    folder: "Deleted folder"
};

export interface ReferenceLabelParams {
    kind: ReferenceKind;
    id: string;
    name: string | null;
    state: ReferenceState;
}

export interface RuleReferencesMaps {
    users: ReadonlyMap<string, ReferenceLabel>;
    teams: ReadonlyMap<string, ReferenceLabel>;
    folders: ReadonlyMap<string, ReferenceLabel>;
    userTeamIds: ReadonlyMap<string, string[]>;
}

export interface ResolveRuleReferencesParams {
    previous: RuleReferences;
    requested: RuleReferenceIds;
    users: WorkflowUserSummary[];
    missingUserIds: string[];
    teams: WorkflowTeamSummary[];
    missingTeamIds: string[];
    folders: AppFolder[];
    folderExistence: ReadonlyMap<string, boolean>;
}

export class RuleReferences {
    readonly users: ReadonlyMap<string, ReferenceLabel>;
    readonly teams: ReadonlyMap<string, ReferenceLabel>;
    readonly folders: ReadonlyMap<string, ReferenceLabel>;
    readonly userTeamIds: ReadonlyMap<string, string[]>;

    private constructor(maps: RuleReferencesMaps) {
        this.users = maps.users;
        this.teams = maps.teams;
        this.folders = maps.folders;
        this.userTeamIds = maps.userTeamIds;
    }

    static create(maps: RuleReferencesMaps): RuleReferences {
        return new RuleReferences(maps);
    }

    static empty(): RuleReferences {
        return new RuleReferences({
            users: new Map(),
            teams: new Map(),
            folders: new Map(),
            userTeamIds: new Map()
        });
    }

    static resolve(params: ResolveRuleReferencesParams): RuleReferences {
        const withUsers = params.previous.withFoundUsers(params.users);
        const withTeams = withUsers.withFoundTeams(params.teams);

        const users = new Map(withTeams.users);
        for (const id of params.missingUserIds) {
            const deleted = withTeams.labelFor({ kind: "user", id, name: null, state: "deleted" });
            users.set(id, deleted);
        }
        const teams = new Map(withTeams.teams);
        for (const id of params.missingTeamIds) {
            const deleted = withTeams.labelFor({ kind: "team", id, name: null, state: "deleted" });
            teams.set(id, deleted);
        }

        const folders = new Map(withTeams.folders);
        for (const requested of params.requested.folders) {
            const id = requested.id;
            const listed = params.folders.find(folder => folder.id === id);
            if (listed !== undefined) {
                const found = withTeams.labelFor({
                    kind: "folder",
                    id,
                    name: listed.path,
                    state: "found"
                });
                folders.set(id, found);
                continue;
            }
            const exists = params.folderExistence.get(id);
            if (exists === true) {
                const restricted = withTeams.labelFor({
                    kind: "folder",
                    id,
                    name: null,
                    state: "restricted"
                });
                folders.set(id, restricted);
            }
            if (exists === false) {
                const deleted = withTeams.labelFor({
                    kind: "folder",
                    id,
                    name: null,
                    state: "deleted"
                });
                folders.set(id, deleted);
            }
        }

        return new RuleReferences({ ...withTeams, users, teams, folders });
    }

    withFoundUsers(users: WorkflowUserSummary[]): RuleReferences {
        if (users.length === 0) {
            return this;
        }
        const labels = new Map(this.users);
        const userTeamIds = new Map(this.userTeamIds);
        for (const user of users) {
            const label = this.labelFor({
                kind: "user",
                id: user.id,
                name: user.displayName,
                state: "found"
            });
            labels.set(user.id, label);
            userTeamIds.set(user.id, user.teamIds);
        }
        return new RuleReferences({ ...this, users: labels, userTeamIds });
    }

    withFoundTeams(teams: WorkflowTeamSummary[]): RuleReferences {
        if (teams.length === 0) {
            return this;
        }
        const labels = new Map(this.teams);
        for (const team of teams) {
            const label = this.labelFor({
                kind: "team",
                id: team.id,
                name: team.name,
                state: "found"
            });
            labels.set(team.id, label);
        }
        return new RuleReferences({ ...this, teams: labels });
    }

    pruned(wanted: RuleReferenceIds): RuleReferences {
        const users = RuleReferences.keepWanted(this.users, wanted.userIds);
        const teams = RuleReferences.keepWanted(this.teams, wanted.teamIds);
        const folders = RuleReferences.keepWanted(
            this.folders,
            wanted.folders.map(folder => folder.id)
        );
        const userTeamIds = new Map<string, string[]>();
        for (const id of users.keys()) {
            const teamIds = this.userTeamIds.get(id);
            if (teamIds !== undefined) {
                userTeamIds.set(id, teamIds);
            }
        }
        return new RuleReferences({ users, teams, folders, userTeamIds });
    }

    unresolvedIds(wanted: RuleReferenceIds): RuleReferenceIds {
        return {
            userIds: wanted.userIds.filter(id => !this.users.has(id)),
            teamIds: wanted.teamIds.filter(id => !this.teams.has(id)),
            folders: wanted.folders.filter(folder => !this.folders.has(folder.id))
        };
    }

    labelFor(params: ReferenceLabelParams): ReferenceLabel {
        if (params.state === "restricted") {
            return { id: params.id, label: RESTRICTED_FOLDER, state: params.state };
        }
        if (params.state === "deleted") {
            return { id: params.id, label: DELETED_LABELS[params.kind], state: params.state };
        }
        const label = params.name === null ? UNKNOWN_ITEM : params.name;

        return { id: params.id, label, state: params.state };
    }

    private static keepWanted(
        source: ReadonlyMap<string, ReferenceLabel>,
        ids: string[]
    ): Map<string, ReferenceLabel> {
        const kept = new Map<string, ReferenceLabel>();
        for (const id of ids) {
            const label = source.get(id);
            if (label !== undefined) {
                kept.set(id, label);
            }
        }
        return kept;
    }
}
