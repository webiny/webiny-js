import type { RoutingInspection } from "~/admin/editor/domain/types.js";
import type { RuleReferences } from "~/admin/editor/model/rules/RuleReferences.js";
import type { WorkflowTeamSummary } from "~/admin/editor/domain/types.js";
import type { WorkflowUserSummary } from "~/admin/editor/domain/types.js";
import type { InspectionNames } from "~/admin/editor/model/testRouting/TestRoutingContext.js";

export interface InspectionLookupIds {
    userIds: string[];
    teamIds: string[];
}

export interface BuildInspectionNamesParams {
    references: RuleReferences;
    // The users and teams the lookups found.
    users: WorkflowUserSummary[];
    teams: WorkflowTeamSummary[];
}

export class InspectionNameLookup {
    /*
     * The ids of an inspection whose names the editor does not know yet (R301): the candidates, the
     * skipped people the server left unnamed (Copy gap 4) and the narrowed team. An id the maps hold in
     * any state is known: found gives a name, deleted or restricted is known to have none. The owner
     * carries its own name. Pure.
     */
    public static lookupIds(
        inspection: RoutingInspection,
        references: RuleReferences
    ): InspectionLookupIds {
        const userIds: string[] = [];
        const teamIds: string[] = [];

        for (const id of inspection.candidateIds) {
            if (!references.users.has(id)) {
                InspectionNameLookup.addUnique(userIds, id);
            }
        }
        for (const person of inspection.skipped) {
            if (person.displayName === null && !references.users.has(person.userId)) {
                InspectionNameLookup.addUnique(userIds, person.userId);
            }
        }

        const narrowed = inspection.narrowedTeamId;
        if (narrowed !== null && !references.teams.has(narrowed)) {
            InspectionNameLookup.addUnique(teamIds, narrowed);
        }

        return { userIds, teamIds };
    }

    /*
     * The names Test routing composes with (R301): the found references first, then the looked-up users
     * and teams. A deleted or restricted reference has no name and is left out. Pure.
     */
    public static build(params: BuildInspectionNamesParams): InspectionNames {
        const users = new Map<string, string>();
        for (const label of params.references.users.values()) {
            if (label.state === "found") {
                users.set(label.id, label.label);
            }
        }
        for (const user of params.users) {
            users.set(user.id, user.displayName);
        }

        const teams = new Map<string, string>();
        for (const label of params.references.teams.values()) {
            if (label.state === "found") {
                teams.set(label.id, label.label);
            }
        }
        for (const team of params.teams) {
            teams.set(team.id, team.name);
        }

        return { users, teams };
    }

    private static addUnique(list: string[], id: string): void {
        if (!list.includes(id)) {
            list.push(id);
        }
    }
}
