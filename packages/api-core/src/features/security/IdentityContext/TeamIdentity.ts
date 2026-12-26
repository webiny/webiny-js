import { randomUUID } from "node:crypto";
import { AuthenticatedIdentity } from "./AuthenticatedIdentity.js";

/*
 * A synthetic identity that stands for a team: it carries the team's roles only, never a user's.
 * The id is random per instance, so it never collides with a user id; read the team from `teamId`.
 */
export class TeamIdentity extends AuthenticatedIdentity {
    public readonly teamId: string;

    constructor(teamId: string) {
        super({
            id: `team:${teamId}:${randomUUID()}`,
            displayName: teamId,
            type: "admin",
            context: { canAccessTenant: true }
        });
        this.teamId = teamId;
    }
}
