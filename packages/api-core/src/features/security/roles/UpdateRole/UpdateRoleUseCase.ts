import { Result } from "@webiny/feature/api";
import { UpdateRoleUseCase as UseCase } from "./abstractions.js";
import { RolesRepository } from "../shared/abstractions.js";
import { IdentityContext } from "../../IdentityContext/abstractions.js";
import { canGrantPermissions } from "../../utils/canGrantPermissions.js";
import { CANNOT_GRANT_PERMISSIONS_MESSAGE } from "../../utils/canGrantPermissions.js";
import { EventPublisher } from "~/features/eventPublisher/index.js";
import { updateRoleValidation } from "./schema.js";
import { RoleBeforeUpdateEvent } from "./events.js";
import { RoleAfterUpdateEvent } from "./events.js";
import type { Role } from "../shared/types.js";
import type { UpdateRoleInput } from "../shared/types.js";
import { descriptionOnUpdate } from "../../shared/description.js";
import { definedOnly } from "../../shared/definedOnly.js";
import { NotAuthorizedError } from "../shared/errors.js";
import { CannotUpdatePluginRolesError } from "../shared/errors.js";
import { CannotUpdateSystemRolesError } from "../shared/errors.js";
import { RoleValidationError } from "../shared/errors.js";

class UpdateRoleUseCaseImpl implements UseCase.Interface {
    private repository: RolesRepository.Interface;
    private identityContext: IdentityContext.Interface;
    private eventPublisher: EventPublisher.Interface;

    constructor(
        repository: RolesRepository.Interface,
        identityContext: IdentityContext.Interface,
        eventPublisher: EventPublisher.Interface
    ) {
        this.repository = repository;
        this.identityContext = identityContext;
        this.eventPublisher = eventPublisher;
    }

    async execute(id: string, input: UpdateRoleInput): Promise<Result<Role, UseCase.Error>> {
        const hasPermission = await this.identityContext.getPermission("security.role");
        if (!hasPermission) {
            return Result.fail(new NotAuthorizedError());
        }

        const validation = updateRoleValidation.safeParse(input);
        if (!validation.success) {
            return Result.fail(new RoleValidationError(validation.error.issues[0].message));
        }

        const existingResult = await this.repository.get({ id });
        if (existingResult.isFail()) {
            return Result.fail(existingResult.error);
        }

        const existingRole = existingResult.value;

        // Check if role is created via plugin
        if (existingRole.plugin) {
            return Result.fail(new CannotUpdatePluginRolesError());
        }

        // Security: system roles (e.g. "Full Access") are managed by the system only.
        if (existingRole.system && this.identityContext.isAuthorizationEnabled()) {
            return Result.fail(new CannotUpdateSystemRolesError());
        }

        // Security: a role may only carry permissions the caller holds. The role's current
        // permissions are checked too, so a role the caller can't grant can't be renamed or
        // trimmed into something else either.
        const permissionsToCheck = [existingRole.permissions];
        if (validation.data.permissions) {
            permissionsToCheck.push(validation.data.permissions);
        }
        if (!(await canGrantPermissions(this.identityContext, permissionsToCheck))) {
            return Result.fail(
                new NotAuthorizedError({ message: CANNOT_GRANT_PERMISSIONS_MESSAGE })
            );
        }

        // `description` is pulled out of the spread because it is the one field that accepts null.
        // Normalising it here keeps null out of both the entity and the published events, whose
        // input type declares `description?: string`.
        const { description, ...rest } = validation.data;

        const changes: UpdateRoleInput = {
            ...definedOnly(rest),
            ...descriptionOnUpdate(description)
        };

        const updatedRole: Role = {
            ...existingRole,
            ...changes
        };

        await this.eventPublisher.publish(
            new RoleBeforeUpdateEvent({
                original: existingRole,
                updated: updatedRole,
                input: changes
            })
        );

        const result = await this.repository.update(updatedRole);

        if (result.isFail()) {
            return Result.fail(result.error);
        }

        await this.eventPublisher.publish(
            new RoleAfterUpdateEvent({
                original: existingRole,
                updated: updatedRole,
                input: changes
            })
        );

        return Result.ok(updatedRole);
    }
}

export const UpdateRoleUseCase = UseCase.createImplementation({
    implementation: UpdateRoleUseCaseImpl,
    dependencies: [RolesRepository, IdentityContext, EventPublisher]
});
