import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { AdminUser } from "@webiny/api-core/types/users.js";
import type { NotAuthorizedError } from "@webiny/api-core/features/users/shared/errors.js";
import type { EmailTakenError } from "@webiny/api-core/features/users/shared/errors.js";
import type { UserValidationError } from "@webiny/api-core/features/users/shared/errors.js";
import type { RepositoryError } from "@webiny/api-core/features/users/shared/abstractions.js";
import type { CognitoAccountExistsError } from "~/api/domain/errors.js";
import type { CognitoAccountInOtherTenantError } from "~/api/domain/errors.js";
import type { CognitoCreateUserError } from "~/api/domain/errors.js";

export interface CreateAdminUserInput {
    id?: string;
    displayName?: string;
    email: string;
    firstName?: string;
    lastName?: string;
    password: string;
    avatar?: Record<string, any> | null;
    roles?: string[];
    teams?: string[];
}

export interface ICreateUserUseCaseErrors {
    authorization: NotAuthorizedError;
    validation: UserValidationError;
    emailTaken: EmailTakenError;
    repository: RepositoryError;
    cognitoAccountExists: CognitoAccountExistsError;
    cognitoAccountInOtherTenant: CognitoAccountInOtherTenantError;
    cognitoCreateUser: CognitoCreateUserError;
}

type CreateAdminUserError = ICreateUserUseCaseErrors[keyof ICreateUserUseCaseErrors];

export interface ICreateUserUseCase {
    execute(input: CreateAdminUserInput): Promise<Result<AdminUser, CreateAdminUserError>>;
}

export const CreateUserUseCase = createAbstraction<ICreateUserUseCase>("CreateUserUseCase");

export namespace CreateUserUseCase {
    export type Interface = ICreateUserUseCase;
    export type Input = CreateAdminUserInput;
    export type Output = AdminUser;
    export type Error = CreateAdminUserError;
}
