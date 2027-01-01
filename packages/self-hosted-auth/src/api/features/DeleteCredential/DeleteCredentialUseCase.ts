import { DeleteCredentialUseCase as UseCaseAbstraction } from "./abstractions.js";
import type { DeleteCredentialInput } from "./abstractions.js";
import { LoginDirectory } from "~/api/features/LoginDirectory/index.js";
import { CredentialsRepository } from "~/api/repositories/CredentialsRepository.js";

class DeleteCredentialUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private credentials: CredentialsRepository.Interface,
        private directory: LoginDirectory.Interface
    ) {}

    async execute(input: DeleteCredentialInput) {
        /*
         * No authorization here: the installer and `DeleteAdminUserUseCase` are the callers, and the
         * latter checks `adminUsers.user` before it gets this far.
         */
        const deleted = await this.credentials.delete({ userId: input.userId });
        if (deleted.isFail()) {
            return deleted;
        }
        return this.directory.release(input.email);
    }
}

export const DeleteCredentialUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteCredentialUseCaseImpl,
    dependencies: [CredentialsRepository, LoginDirectory]
});
