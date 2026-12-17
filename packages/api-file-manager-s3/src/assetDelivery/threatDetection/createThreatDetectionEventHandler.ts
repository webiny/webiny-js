import type { Container } from "@webiny/feature/api";
import type { EventBridgeEvent } from "@webiny/aws-sdk/types/index.js";
import {
    EventBridgeInputHandler,
    type EventBridgeResult
} from "@webiny/api-kernel-aws/abstractions/handlers/EventBridgeInputHandler.js";
import { RequestContainer } from "@webiny/api-kernel-core";
import { GetTenantByIdUseCase } from "@webiny/api-core/features/tenancy/GetTenantById/index.js";
import type { IGetTenantByIdUseCase } from "@webiny/api-core/features/tenancy/GetTenantById/abstractions.js";
import { TenantScopes } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import type { InputContext, NextFunction } from "@webiny/api-kernel-core";
import type { ApiCoreContext } from "@webiny/api-core/types/core.js";
import { FeatureFlags } from "@webiny/api-core/features/featureFlags/abstractions.js";
import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import { processThreatScanResult } from "./processThreatScanResult.js";
import { FileObjectKey } from "@webiny/api-file-manager/domain/file/FileObjectKey.js";
import type { GuardDutyEvent } from "./types.js";
import { FileDeliveryMetadata } from "@webiny/api-file-manager/domain/file/FileDeliveryMetadata.js";
import type { FileDeliveryMetadataDto } from "@webiny/api-file-manager/domain/file/FileDeliveryMetadata.js";

const DETAIL_TYPE = "GuardDuty Malware Protection Object Scan Result";

class ThreatDetectionEventBridgeLambdaHandlerImpl implements EventBridgeInputHandler.Interface {
    constructor(
        private container: Container,
        private tenantScopes: TenantScopes.Interface,
        private getTenantById: IGetTenantByIdUseCase
    ) {}

    async execute(
        inputCtx: InputContext<EventBridgeEvent<string, GuardDutyEvent>>,
        next: NextFunction
    ): Promise<EventBridgeResult> {
        const payload = inputCtx.input;
        // Not a scan result: the next handler may own it.
        if (payload["detail-type"] !== DETAIL_TYPE) {
            return next();
        }

        if (!this.container.resolve(FeatureFlags).get().isEnabled("fileManager.threatDetection")) {
            return { success: true };
        }

        const objectKey = payload.detail.s3ObjectDetails.objectKey;
        const keyValueStore = this.container.resolve(GlobalKeyValueStore);
        let tenant: Tenant | null = null;

        try {
            const fileId = FileObjectKey.from(objectKey).id();
            const storeKey = FileDeliveryMetadata.storeKey(fileId);
            const result = await keyValueStore.get<FileDeliveryMetadataDto>(storeKey);

            if (result.isOk()) {
                const tenantResult = await this.getTenantById.execute(result.value.tenant);
                if (tenantResult.isOk()) {
                    tenant = tenantResult.value;
                }
            }
        } catch {
            // If metadata can't be loaded, ignore — likely a rendition file.
        }

        if (!tenant) {
            await processThreatScanResult(
                { container: this.container } as unknown as ApiCoreContext,
                payload.detail,
                null
            );
            return { success: true };
        }

        // The file is the tenant's: handle it with that tenant's services.
        await this.tenantScopes.withTenant(tenant, async scope => {
            await processThreatScanResult(
                { container: scope.resolve(RequestContainer) } as unknown as ApiCoreContext,
                payload.detail,
                scope.tenant.id
            );
        });
        return { success: true };
    }
}

export const ThreatDetectionEventBridgeLambdaHandler = EventBridgeInputHandler.createImplementation(
    {
        implementation: ThreatDetectionEventBridgeLambdaHandlerImpl,
        dependencies: [RequestContainer, TenantScopes, GetTenantByIdUseCase]
    }
);

/**
 * @deprecated Use ThreatDetectionEventBridgeLambdaHandler instead.
 */
export const createThreatDetectionEventHandler = () => {
    return [];
};
