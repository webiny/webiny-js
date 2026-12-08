import { mdbid } from "@webiny/utils";
import { createImplementation } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import { EventPublisher } from "~/features/eventPublisher/index.js";
import { CreateTeam } from "./abstractions.js";
import { TeamsRepository } from "../shared/abstractions.js";
import { RolesRepository } from "../../roles/shared/abstractions.js";
import { IdentityContext } from "../../IdentityContext/abstractions.js";
import { canAssignRolesAndTeams } from "../../utils/canAssignRolesAndTeams.js";
import { CANNOT_GRANT_PERMISSIONS_MESSAGE } from "../../utils/canGrantPermissions.js";
import { createTeamValidation } from "./schema.js";
import { TeamBeforeCreateEvent } from "./events.js";
import { TeamAfterCreateEvent } from "./events.js";
import type { Team } from "../shared/types.js";
import type { CreateTeamInput } from "../shared/types.js";
import { NotAuthorizedError } from "../shared/errors.js";
import { TeamExistsError } from "../shared/errors.js";
import { TeamValidationError } from "../shared/errors.js";
import { descriptionOnCreate } from "../../shared/description.js";
import { resolveRoleIdentifiers } from "../shared/resolveRoleIdentifiers.js";

export class CreateTeamUseCase implements CreateTeam.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private eventPublisher: EventPublisher.Interface,
        private repository: TeamsRepository.Interface,
        private rolesRepository: RolesRepository.Interface
    ) {}

    async execute(input: CreateTeamInput): Promise<Result<Team, CreateTeam.Error>> {
        const hasPermission = await this.identityContext.getPermission("security.team");

        if (!hasPermission) {
            return Result.fail(new NotAuthorizedError());
        }

        const validation = createTeamValidation.safeParse(input);
        if (!validation.success) {
            return Result.fail(new TeamValidationError(validation.error.issues[0].message));
        }

        const identity = this.identityContext.getIdentity();
        const data = validation.data;

        // Check if team with same slug already exists
        const existingTeamResult = await this.repository.get({ slug: data.slug });
        if (existingTeamResult.isOk()) {
            return Result.fail(new TeamExistsError(data.slug));
        }

        // A slug here would be stored verbatim and then match no role, leaving a team that grants
        // nothing. Resolved before the entity is built so the events carry the stored IDs.
        const roleIdsResult = await resolveRoleIdentifiers(this.rolesRepository, data.roles);

        if (roleIdsResult.isFail()) {
            return Result.fail(roleIdsResult.error);
        }

        // Security: a team may only carry roles whose permissions the caller holds. Checked on the
        // resolved IDs: a slug would match no role by ID and so pass the check while granting the role.
        const canAssign = await canAssignRolesAndTeams({
            identityContext: this.identityContext,
            rolesRepository: this.rolesRepository,
            teamsRepository: this.repository,
            roles: roleIdsResult.value,
            teams: []
        });
        if (!canAssign) {
            return Result.fail(
                new NotAuthorizedError({ message: CANNOT_GRANT_PERMISSIONS_MESSAGE })
            );
        }

        // Normalised up front so that null reaches neither the entity nor the published events.
        const createInput: CreateTeamInput = {
            ...data,
            description: descriptionOnCreate(data.description),
            roles: roleIdsResult.value
        };

        const team: Team = {
            id: mdbid(),
            name: createInput.name,
            slug: createInput.slug,
            description: descriptionOnCreate(createInput.description),
            roles: createInput.roles,
            system: input.system || false,
            createdOn: new Date().toISOString(),
            createdBy: {
                id: identity.id,
                displayName: identity.displayName,
                type: identity.type
            },
            plugin: false
        };

        await this.eventPublisher.publish(new TeamBeforeCreateEvent({ team, input: createInput }));

        const result = await this.repository.create(team);

        if (result.isFail()) {
            return Result.fail(result.error);
        }

        await this.eventPublisher.publish(new TeamAfterCreateEvent({ team, input: createInput }));

        return Result.ok(team);
    }
}

export const CreateTeamUseCaseImpl = createImplementation({
    abstraction: CreateTeam,
    implementation: CreateTeamUseCase,
    dependencies: [IdentityContext, EventPublisher, TeamsRepository, RolesRepository]
});
