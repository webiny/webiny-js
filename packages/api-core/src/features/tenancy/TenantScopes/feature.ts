import { createFeature } from "@webiny/feature/api";
import type { Container } from "@webiny/di";
import { TenantScopes } from "./TenantScopes.js";
import { KernelFramedTenantContainerFactory } from "./KernelFramedTenantContainerFactory.js";
import { TenantScopeUsage } from "./TenantScopeUsage.js";
import { TenantScopeChainRunnerDecorator } from "./TenantScopeChainRunnerDecorator.js";
import { BackgroundTaskTenantSource } from "./BackgroundTaskTenantSource.js";
import { ScheduledActionTenantSource } from "./ScheduledActionTenantSource.js";
import { TenantNeutralRequestContextFeature } from "~/features/requestContext/feature.js";
import { TenantStorages } from "~/features/tenancy/TenantStorages/TenantStorages.js";
import { RootScopeTenantCache } from "~/features/tenancy/RootScope/RootScopeTenantCache.js";

/**
 * Root part of tenant scopes: every event's handler chain runs in its tenant's scope, and the tenant
 * of background tasks and scheduled actions comes from their payload. Each transport registers an
 * `InputTenantSource` for its own events next to it. An HTTP transport's says its chain runs at
 * request level: the HTTP router enters the tenant's scope itself.
 *
 * It also holds the deploy's storages (`TenantStorages`), from the `TenantStorageBackend`s the
 * storages register in the root, and the default storage when none names it.
 */
export const TenantScopesRootFeature = createFeature({
    name: "TenantScopesRoot",
    register(container: Container) {
        container.register(TenantStorages).inSingletonScope();
        container.registerDecorator(TenantScopeChainRunnerDecorator);
        container.register(BackgroundTaskTenantSource);
        container.register(ScheduledActionTenantSource);
    }
});

/**
 * The tenant-neutral part of a request, for the request container: the raw request values (tenant
 * id, token, assume-permissions), the request's tenant loader, the request's tenant cache, and
 * `TenantScopes` with its usage reporter. It holds no storage: the request's tenant is read in root's
 * scope, where every tenant's record is, and everything tenant-specific registers in each tenant
 * scope, on that tenant's storage, through `TenantScopeRegistration`. `TenantScopes` reads its cache
 * size from the build params, which the root holds (they come from the deploy, not the request).
 */
export const TenantNeutralRequestFeature = createFeature({
    name: "TenantNeutralRequest",
    register(container: Container) {
        container.register(RootScopeTenantCache).inSingletonScope();
        TenantNeutralRequestContextFeature.register(container);
        container.register(TenantScopeUsage).inSingletonScope();
        container.register(KernelFramedTenantContainerFactory).inSingletonScope();
        container.register(TenantScopes).inSingletonScope();
    }
});
