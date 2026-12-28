import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import type { AdminUser } from "@webiny/api-core/types/users.js";
import { AppInstaller } from "@webiny/api-core/features/tenancy/InstallTenant/index.js";
import { GetRoleUseCase } from "@webiny/api-core/features/security/roles/GetRole/index.js";
import { DeleteUserUseCase } from "@webiny/api-core/features/users/DeleteUser/index.js";
import { CreateAdminUserUseCase } from "~/api/features/CreateAdminUser/index.js";
import { DeleteCredentialUseCase } from "~/api/features/DeleteCredential/index.js";

interface UserInstallationData {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
}

/**
 * Seeds the first admin user for the self-hosted IdP, the way any other admin user is created. A
 * user whose password can't be stored is removed again, so a half-installed user never lingers.
 */
class UserInstallerImpl implements AppInstaller.Interface<UserInstallationData> {
    readonly alwaysRun = false;
    readonly appName = "SelfHostedAuth";
    readonly dependsOn = ["Security"];
    private createdUser: AdminUser | undefined;

    constructor(
        private getRole: GetRoleUseCase.Interface,
        private createAdminUser: CreateAdminUserUseCase.Interface,
        private deleteUserUseCase: DeleteUserUseCase.Interface,
        private deleteCredentialUseCase: DeleteCredentialUseCase.Interface
    ) {}

    async install(_tenant: Tenant, data: UserInstallationData): Promise<void> {
        const roleResult = await this.getRole.execute({ slug: "full-access" });
        if (roleResult.isFail()) {
            throw new Error(`Failed to get full-access role: ${roleResult.error.message}`);
        }

        const role = roleResult.value;

        const created = await this.createAdminUser.execute({
            email: data.email,
            firstName: data.firstName,
            lastName: data.lastName,
            displayName: `${data.firstName} ${data.lastName}`,
            password: data.password,
            roles: [role.id],
            teams: []
        });
        if (created.isFail()) {
            throw new Error(`Failed to create admin user: ${created.error.message}`);
        }

        this.createdUser = created.value;
    }

    async uninstall(_tenant: Tenant): Promise<void> {
        if (!this.createdUser) {
            return;
        }

        // Deleting the user does not cascade to credentials, so remove both. The user goes
        // second either way: a credential that outlives its user still holds its address, and the
        // address is unique, so the next install using it would fail on a constraint instead.
        const deletedCredential = await this.deleteCredentialUseCase.execute({
            userId: this.createdUser.id,
            email: this.createdUser.email
        });

        await this.deleteUserUseCase.execute(this.createdUser.id);
        this.createdUser = undefined;

        if (deletedCredential.isFail()) {
            throw new Error(
                `Deleted the admin user but not its password: ${deletedCredential.error.message}`
            );
        }
    }
}

export const UserInstaller = AppInstaller.createImplementation({
    implementation: UserInstallerImpl,
    dependencies: [
        GetRoleUseCase,
        CreateAdminUserUseCase,
        DeleteUserUseCase,
        DeleteCredentialUseCase
    ]
});
