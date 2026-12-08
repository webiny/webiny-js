import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { TeamNotFoundError } from "~/domain/team/errors.js";
import type { Team } from "../../types.js";
import { GetTeamRepository as RepositoryAbstraction } from "./abstractions.js";
import { GetTeamGateway } from "./abstractions.js";

class GetTeamRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: GetTeamGateway.Interface) {}

    async execute(id: string): RepositoryAbstraction.Return {
        let team: Team | null;
        try {
            team = await this.gateway.execute(id);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        if (!team) {
            return Result.fail(new TeamNotFoundError());
        }

        return Result.ok(team);
    }
}

export const GetTeamRepository = RepositoryAbstraction.createImplementation({
    implementation: GetTeamRepositoryImpl,
    dependencies: [GetTeamGateway]
});
