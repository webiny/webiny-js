import { PublicUrls } from "@webiny/api-core/features/publicUrls/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import type { PersistenceErrorSource } from "~/api/domain/PersistenceErrorSource.js";
import { ReviewTargetLink } from "~/api/features/notifications/ReviewTargetLink/abstractions.js";
import { ReviewTargetLinkService as Abstraction } from "./abstractions.js";

class ReviewTargetLinkServiceImpl implements Abstraction.Interface {
    public constructor(
        private publicUrls: PublicUrls.Interface,
        private tenantContext: TenantContext.Interface,
        private logger: Logger.Interface,
        private links: ReviewTargetLink.Interface[]
    ) {}

    public async getUrl(params: Abstraction.Params): Promise<string | null> {
        try {
            const link = this.links.findLast(item => item.canLink(params.model));
            if (!link) {
                return null;
            }
            const adminUrl = await this.publicUrls.getAdminUrl();
            if (!adminUrl.isKnown()) {
                return null;
            }
            const tenantId = this.tenantContext.getTenant()?.id;
            if (!tenantId) {
                return null;
            }

            const path = link.getPath({
                model: params.model,
                targetId: params.targetId,
                targetRevisionId: params.targetRevisionId
            });
            const separator = path.includes("?") ? "&" : "?";
            const base = adminUrl.toString();
            const url = `${base}${path}${separator}tenantId=${encodeURIComponent(tenantId)}`;
            if (!params.reviewId) {
                return url;
            }
            return `${url}&reviewId=${encodeURIComponent(params.reviewId)}`;
        } catch (error) {
            const source: PersistenceErrorSource =
                error instanceof Error ? error : new Error(String(error));
            this.logger.error(
                {
                    errorCode: source.code,
                    errorName: source.name,
                    model: params.model,
                    targetId: params.targetId
                },
                "Could not build the workflow notification link."
            );
            return null;
        }
    }
}

export const ReviewTargetLinkService = Abstraction.createImplementation({
    implementation: ReviewTargetLinkServiceImpl,
    dependencies: [PublicUrls, TenantContext, Logger, [ReviewTargetLink, { multiple: true }]]
});
