import { Result, createImplementation } from "@webiny/feature/api";
import { EventPublisher } from "~/features/eventPublisher/index.js";
import { mdbid } from "@webiny/utils";
import { CreateTenantUseCase as UseCaseAbstraction } from "./abstractions.js";
import { CreateTenantRepository } from "./abstractions.js";
import { TenantBeforeCreateEvent, TenantAfterCreateEvent } from "./events.js";
import type { Tenant, CreateTenantInput } from "~/types/tenancy.js";
import {
    CreateTenantError,
    InvalidTenantIdError,
    ParentTenantNotFoundError,
    TenantAlreadyExistsError
} from "~/features/tenancy/CreateTenant/errors.js";
import { GetTenantByIdUseCase } from "~/features/tenancy/GetTenantById/abstractions.js";
import { RootTenantId } from "~/features/tenancy/TenantStorages/RootTenantId.js";
import { TenantStorageId } from "~/features/tenancy/TenantStorages/TenantStorageId.js";
import { TenantStorages } from "~/features/tenancy/TenantStorages/abstractions.js";
import { TenantPath } from "~/features/tenancy/shared/TenantPath.js";

class CreateTenantUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private eventPublisher: EventPublisher.Interface,
        private repository: CreateTenantRepository.Interface,
        private getTenantById: GetTenantByIdUseCase.Interface,
        private tenantStorages: TenantStorages.Interface
    ) {}

    async execute(data: CreateTenantInput) {
        if (data.id) {
            /* The id is a segment of the tenant's path, and of DynamoDB keys. */
            const character = TenantPath.findForbiddenCharacter(data.id);
            if (character) {
                return Result.fail(new InvalidTenantIdError(data.id, character));
            }

            /* Never overwrite an existing tenant: its data is keyed by the tenant id. */
            const existing = await this.getTenantById.execute(data.id);
            if (existing.isOk()) {
                return Result.fail(new TenantAlreadyExistsError(data.id));
            }
        }

        const id = data.id ?? mdbid();
        const placement = await this.placeInHierarchy(id, data.parent);
        if (placement.isFail()) {
            return Result.fail(placement.error);
        }

        const defaultStorage = TenantStorageId.from(this.tenantStorages.getDefault().id);
        const tenant: Tenant = {
            ...data,
            id,
            status: "disabled",
            isInstalled: false,
            settings: defaultStorage.recordForNew({ id, settings: data.settings }),
            savedOn: new Date().toISOString(),
            createdOn: new Date().toISOString(),
            ...placement.value
        };

        await this.eventPublisher.publish(new TenantBeforeCreateEvent({ tenant, input: data }));
        // A handler may have replaced the settings.
        tenant.settings = defaultStorage.recordForNew(tenant);

        let createdTenant: Tenant;
        try {
            createdTenant = await this.repository.create(tenant);
        } catch (e) {
            return Result.fail(new CreateTenantError({ reason: e.message }));
        }

        await this.eventPublisher.publish(
            new TenantAfterCreateEvent({ tenant: createdTenant, input: data })
        );

        return Result.ok(createdTenant);
    }

    /**
     * Root has no parent. Any other tenant's parent is the tenant that creates it, root when the
     * caller names none, and its path continues the parent's.
     */
    private async placeInHierarchy(
        id: string,
        parentId: string | null | undefined
    ): Promise<Result<Pick<Tenant, "parent" | "path">, ParentTenantNotFoundError>> {
        if (RootTenantId.isRoot(id)) {
            return Result.ok({ parent: null, path: TenantPath.forNew(id, null).toString() });
        }

        const parent = parentId || RootTenantId.VALUE;
        const parentPath = await this.pathOf(parent);
        if (!parentPath) {
            return Result.fail(new ParentTenantNotFoundError(id, parent));
        }

        return Result.ok({ parent, path: TenantPath.forNew(id, parentPath).toString() });
    }

    private async pathOf(tenantId: string): Promise<TenantPath | null> {
        const tenant = await this.getTenantById.execute(tenantId);
        return TenantPath.forParent(tenantId, tenant.isOk() ? tenant.value : null);
    }
}

export const CreateTenantUseCase = createImplementation({
    abstraction: UseCaseAbstraction,
    implementation: CreateTenantUseCaseImpl,
    dependencies: [EventPublisher, CreateTenantRepository, GetTenantByIdUseCase, TenantStorages]
});
