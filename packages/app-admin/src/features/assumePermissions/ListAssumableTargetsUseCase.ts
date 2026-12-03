import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ListAssumableTargetsGateway } from "./abstractions.js";
import { ListAssumableTargetsUseCase as Abstraction } from "./abstractions.js";

type Entry = ListAssumableTargetsGateway.Dto["roles"][number];

function toRole(role: Entry): Abstraction.Target {
    return { type: "role", id: role.id, name: role.name };
}

function toTeam(team: Entry): Abstraction.Target {
    return { type: "team", id: team.id, name: team.name };
}

class ListAssumableTargetsUseCaseImpl implements Abstraction.Interface {
    constructor(private gateway: ListAssumableTargetsGateway.Interface) {}

    // No repository: this use case does the repository's job and turns the gateway's error into
    // a failed `Result`.
    async execute(params: Abstraction.Params): Abstraction.Return {
        let dto: ListAssumableTargetsGateway.Dto;
        try {
            dto = await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }

        const roles = dto.roles.map(toRole);
        const teams = dto.teams.map(toTeam);

        return Result.ok({ roles, teams });
    }
}

export const ListAssumableTargetsUseCase = Abstraction.createImplementation({
    implementation: ListAssumableTargetsUseCaseImpl,
    dependencies: [ListAssumableTargetsGateway]
});
