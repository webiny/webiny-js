import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { AdminUser } from "@webiny/api-core/types/users.js";
import type { NotAuthorizedError } from "@webiny/api-core/features/users/shared/errors.js";
import type { EmailTakenError } from "@webiny/api-core/features/users/shared/errors.js";
import type { UserValidationError } from "@webiny/api-core/features/users/shared/errors.js";
import { UpdateUserUseCase as CoreUpdateUserUseCase } from "@webiny/api-core/features/users/UpdateUser/index.js";
import type { FindUserRecordsUseCase } from "@webiny/api-core/features/users/FindUserRecords/index.js";
import type { RepositoryError } from "@webiny/api-core/features/users/shared/abstractions.js";
import type { CognitoSharedAccountError } from "~/api/domain/errors.js";
import type { CognitoUpdateRollbackError } from "~/api/domain/errors.js";
import type { CognitoUpdateUserError } from "~/api/domain/errors.js";

export interface UpdateAdminUserInput {
    displayName?: string;
    email?: string;
    firstName?: string;
    lastName?: string;
    password?: string;
    avatar?: Record<string, any> | null;
    roles?: string[];
    teams?: string[];
}

export interface IUpdateUserUseCaseErrors {
    authorization: NotAuthorizedError;
    validation: UserValidationError;
    emailTaken: EmailTakenError;
    updateAdminUser: CoreUpdateUserUseCase.Error;
    cognitoUpdateUser: CognitoUpdateUserError;
    updateRollback: CognitoUpdateRollbackError;
    sharedAccount: CognitoSharedAccountError;
    findUserRecords: FindUserRecordsUseCase.Error;
    repository: RepositoryError;
}

type IUpdateAdminUserError = IUpdateUserUseCaseErrors[keyof IUpdateUserUseCaseErrors];

export interface IUpdateUserUseCase {
    execute(
        id: string,
        input: UpdateAdminUserInput
    ): Promise<Result<AdminUser, IUpdateAdminUserError>>;
}

export const UpdateUserUseCase = createAbstraction<IUpdateUserUseCase>("UpdateUserUseCase");

export namespace UpdateUserUseCase {
    export type Interface = IUpdateUserUseCase;
    export type Input = UpdateAdminUserInput;
    export type Error = IUpdateAdminUserError;
}
