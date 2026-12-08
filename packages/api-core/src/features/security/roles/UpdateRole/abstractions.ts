import { createAbstraction } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import type { Role } from "../shared/types.js";
import type { UpdateRoleInput as UpdateRoleUseCaseInput } from "../shared/types.js";
import { RolesRepository } from "../shared/abstractions.js";
import { NotAuthorizedError } from "../shared/errors.js";
import { CannotUpdatePluginRolesError } from "../shared/errors.js";
import { CannotUpdateSystemRolesError } from "../shared/errors.js";
import { RoleValidationError } from "../shared/errors.js";

export interface IUpdateRoleUseCaseErrors {
    notAuthorized: NotAuthorizedError;
    cannotUpdatePlugin: CannotUpdatePluginRolesError;
    cannotUpdateSystem: CannotUpdateSystemRolesError;
    validation: RoleValidationError;
}

type UpdateRoleUseCaseError =
    | IUpdateRoleUseCaseErrors[keyof IUpdateRoleUseCaseErrors]
    | RolesRepository.Error;

export interface IUpdateRoleUseCase {
    execute(
        id: string,
        input: UpdateRoleUseCaseInput
    ): Promise<Result<Role, UpdateRoleUseCaseError>>;
}

/** Update an existing security role. */
export const UpdateRoleUseCase = createAbstraction<IUpdateRoleUseCase>("UpdateRoleUseCase");

export namespace UpdateRoleUseCase {
    export type Interface = IUpdateRoleUseCase;
    export type Error = UpdateRoleUseCaseError;
}

export interface RoleBeforeUpdatePayload {
    original: Role;
    updated: Role;
    input: UpdateRoleUseCaseInput;
}

export interface RoleAfterUpdatePayload {
    original: Role;
    updated: Role;
    input: UpdateRoleUseCaseInput;
}
