import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { TeamNotFoundError } from "~/domain/team/errors.js";
import type { Team } from "../../types.js";
import { GetTeamRepository as RepositoryAbstraction, GetTeamGateway } from "./abstractions.js";

class GetTeamRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: GetTeamGateway.Interface) {}

    async execute(id: string): RepositoryAbstraction.Return {
        let team: Team | null;
        try {
            team = await this.gateway.execute(id);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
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
