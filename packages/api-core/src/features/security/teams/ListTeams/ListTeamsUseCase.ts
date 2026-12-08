import { createImplementation } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import { ListTeamsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { TeamsRepository } from "../shared/abstractions.js";
import { IdentityContext } from "../../IdentityContext/abstractions.js";
import type { Team } from "../shared/types.js";
import type { ListTeamsInput } from "../shared/types.js";
import { NotAuthorizedError } from "../shared/errors.js";

export class ListTeamsUseCase implements UseCaseAbstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private repository: TeamsRepository.Interface
    ) {}

    async execute(params: ListTeamsInput = {}): Promise<Result<Team[], UseCaseAbstraction.Error>> {
        const hasPermission = await this.identityContext.getPermission("security.team");

        if (!hasPermission) {
            return Result.fail(new NotAuthorizedError());
        }

        const result = await this.repository.list(params);

        if (result.isFail()) {
            return Result.fail(result.error);
        }

        return Result.ok(result.value);
    }
}

export const ListTeamsUseCaseImpl = createImplementation({
    abstraction: UseCaseAbstraction,
    implementation: ListTeamsUseCase,
    dependencies: [IdentityContext, TeamsRepository]
});
