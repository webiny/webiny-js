import { makeAutoObservable } from "mobx";
import { runInAction } from "mobx";
import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { TenantNotFoundError } from "~/admin/domain/errors.js";
import { CurrentTenantRepository as RepositoryAbstraction } from "./abstractions.js";
import { CurrentTenantGateway } from "./abstractions.js";
import type { Tenant } from "../../shared/Tenant.js";

class CurrentTenantRepositoryImpl implements RepositoryAbstraction.Interface {
    private tenant: Tenant | undefined = undefined;
    private error: RepositoryAbstraction.Error | undefined = undefined;

    constructor(private gateway: CurrentTenantGateway.Interface) {
        makeAutoObservable(this);
    }

    getTenant(): Tenant | undefined {
        return this.tenant;
    }

    getError(): RepositoryAbstraction.Error | undefined {
        return this.error;
    }

    async loadTenant(): RepositoryAbstraction.Return {
        if (this.tenant) {
            return Result.ok(this.tenant);
        }

        let tenant: Tenant | null;
        try {
            tenant = await this.gateway.getTenant();
        } catch (error) {
            return this.fail(DomainError.from(error));
        }

        if (!tenant) {
            return this.fail(new TenantNotFoundError());
        }

        runInAction(() => {
            this.tenant = tenant;
            this.error = undefined;
        });
        return Result.ok(tenant);
    }

    private fail(error: RepositoryAbstraction.Error) {
        runInAction(() => {
            this.error = error;
        });
        return Result.fail(error);
    }
}

export const CurrentTenantRepository = RepositoryAbstraction.createImplementation({
    implementation: CurrentTenantRepositoryImpl,
    dependencies: [CurrentTenantGateway]
});
