import { Result } from "@webiny/feature/api";
import { GetTenantByIdUseCase } from "@webiny/api-core/features/tenancy/GetTenantById/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { TenantScopes } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import type { TenantScope } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import { AccountExistsError } from "~/api/domain/errors.js";
import { CredentialsPersistenceError } from "~/api/domain/errors.js";
import { CredentialsRepository } from "~/api/repositories/CredentialsRepository.js";
import { ExistingLoginFinder } from "./abstractions.js";
import { LoginDirectory as Abstraction } from "./abstractions.js";
import { LoginEmailsRepository } from "./abstractions.js";

type WriteEmail = (tenantId: string) => Promise<Result<boolean, CredentialsPersistenceError>>;
type TakenEmail = Promise<Result<true, AccountExistsError | CredentialsPersistenceError>>;

class LoginDirectoryImpl implements Abstraction.Interface {
    public constructor(
        private readonly emails: LoginEmailsRepository.Interface,
        private readonly existingLogins: ExistingLoginFinder.Interface,
        private readonly tenantContext: TenantContext.Interface,
        private readonly getTenantById: GetTenantByIdUseCase.Interface,
        private readonly tenantScopes: TenantScopes.Interface,
        private readonly logger: Logger.Interface
    ) {}

    public async find(
        email: string
    ): Promise<Result<Abstraction.Login | null, CredentialsPersistenceError>> {
        const tenantId = await this.findTenantId(email);
        if (tenantId.isFail()) {
            return Result.fail(tenantId.error);
        }
        if (tenantId.value === null) {
            return Result.ok(null);
        }

        try {
            const tenant = await this.getTenantById.execute(tenantId.value);
            if (tenant.isFail()) {
                return Result.ok(null);
            }
            const found = await this.inTenant(tenant.value, scope => {
                return scope.resolve(CredentialsRepository).getByEmail({ email });
            });
            if (found.isFail()) {
                return Result.fail(found.error);
            }
            const credential = found.value;
            return Result.ok(credential ? { tenant: tenant.value, credential } : null);
        } catch (error) {
            this.logger.error(
                { error, tenant: tenantId.value },
                "Could not read a login on its tenant's storage."
            );
            return Result.fail(new CredentialsPersistenceError());
        }
    }

    public inTenantOf<T>(
        { tenant }: Abstraction.Login,
        cb: (scope: TenantScope.Interface) => Promise<T>
    ): Promise<T> {
        return this.inTenant(tenant, cb);
    }

    public async reserve(
        email: string
    ): Promise<Result<true, AccountExistsError | CredentialsPersistenceError>> {
        return this.take(email, tenantId => this.emails.reserve(email, tenantId));
    }

    public async hold(
        email: string
    ): Promise<Result<true, AccountExistsError | CredentialsPersistenceError>> {
        return this.takeFreeOrOwn(email, tenantId => this.emails.hold(email, tenantId));
    }

    public async claim(
        email: string
    ): Promise<Result<true, AccountExistsError | CredentialsPersistenceError>> {
        return this.takeFreeOrOwn(email, tenantId => this.emails.claim(email, tenantId));
    }

    public release(email: string): Promise<Result<true, CredentialsPersistenceError>> {
        return this.emails.release(email, this.tenantContext.getTenant().id);
    }

    /*
     * An email in the map is found with one read. Only when it isn't there does it matter whether a
     * storage has a login with it that wasn't added yet.
     */
    private async findTenantId(
        email: string
    ): Promise<Result<string | null, CredentialsPersistenceError>> {
        const known = await this.emails.getTenantId(email);
        if (known.isFail() || known.value !== null) {
            return known;
        }
        const added = await this.existingLogins.addToMap(email);
        const tenantId = await this.emails.getTenantId(email);
        if (tenantId.isOk() && tenantId.value === null && added.isFail()) {
            // The login can be on a storage that couldn't be read.
            return Result.fail(added.error);
        }
        return tenantId;
    }

    /*
     * No login of any storage can change whose an email is once the map has it. So a storage that is
     * down doesn't keep the users of the others from changing their passwords.
     */
    private async takeFreeOrOwn(email: string, write: WriteEmail): TakenEmail {
        const known = await this.emails.getTenantId(email);
        if (known.isFail()) {
            return Result.fail(known.error);
        }
        const isOwn = known.value === this.tenantContext.getTenant().id;
        return isOwn ? this.write(email, write) : this.take(email, write);
    }

    private async take(email: string, write: WriteEmail): TakenEmail {
        // First, or it could take the email of a login that isn't in the map yet.
        const added = await this.existingLogins.addToMap(email);
        if (added.isFail()) {
            return Result.fail(added.error);
        }
        return this.write(email, write);
    }

    private async write(email: string, write: WriteEmail): TakenEmail {
        const taken = await write(this.tenantContext.getTenant().id);
        if (taken.isFail()) {
            return Result.fail(taken.error);
        }
        return taken.value ? Result.ok(true) : Result.fail(new AccountExistsError(email));
    }

    private inTenant<T>(
        tenant: Tenant,
        cb: (scope: TenantScope.Interface) => Promise<T>
    ): Promise<T> {
        // A disabled tenant's users' passwords are still checked and changed.
        return this.tenantScopes.withTenant(tenant, cb, { allowDisabled: true });
    }
}

export const LoginDirectory = Abstraction.createImplementation({
    implementation: LoginDirectoryImpl,
    dependencies: [
        LoginEmailsRepository,
        ExistingLoginFinder,
        TenantContext,
        GetTenantByIdUseCase,
        TenantScopes,
        Logger
    ]
});
