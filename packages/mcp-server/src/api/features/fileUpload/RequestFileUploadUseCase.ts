import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { PublicUrls } from "@webiny/api-core/features/publicUrls/index.js";
import { OAuthActor } from "@webiny/oauth/api/index.js";
import { UploadPagePath } from "~/shared/UploadPagePath.js";
import { FileUploadRequestLimitError } from "~/api/domain/errors.js";
import { FileUploadRequestNotConnectedError } from "~/api/domain/errors.js";
import { FileUploadRequestAdminUrlError } from "~/api/domain/errors.js";
import { FileUploadRequest } from "~/api/domain/FileUploadRequest.js";
import { CreateFileUploadRequestUseCase } from "~/api/features/fileUploadRequests/createFileUploadRequest/index.js";
import { ListFileUploadRequestsUseCase } from "~/api/features/fileUploadRequests/listFileUploadRequests/index.js";
import { RequestFileUploadUseCase as UseCaseAbstraction } from "./abstractions.js";

class RequestFileUploadUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private tenantContext: TenantContext.Interface,
        private publicUrls: PublicUrls.Interface,
        private createRequest: CreateFileUploadRequestUseCase.Interface,
        private listRequests: ListFileUploadRequestsUseCase.Interface
    ) {}

    async execute(input: UseCaseAbstraction.Input) {
        const identity = this.identityContext.getIdentity();
        const actor = OAuthActor.fromIdentity(identity);
        if (!actor) {
            return Result.fail(new FileUploadRequestNotConnectedError());
        }

        const adminUrl = await this.publicUrls.getAdminUrl();
        if (!adminUrl.isKnown()) {
            return Result.fail(new FileUploadRequestAdminUrlError());
        }

        const now = Date.now();
        const existing = await this.listRequests.execute(identity.id);
        if (existing.isFail()) {
            return Result.fail(existing.error);
        }
        const open = existing.value.filter(request => request.isOpen(now));
        if (open.length >= FileUploadRequest.OPEN_LIMIT) {
            return Result.fail(new FileUploadRequestLimitError(FileUploadRequest.OPEN_LIMIT));
        }

        const tenant = this.tenantContext.getTenant();
        const request = FileUploadRequest.create({
            grantId: actor.grantId,
            clientId: actor.clientId,
            clientName: actor.clientName,
            tenant: tenant.id,
            identityId: identity.id,
            name: input.name,
            folderId: input.folderId,
            note: input.note,
            now
        });
        const created = await this.createRequest.execute(request);
        if (created.isFail()) {
            return Result.fail(created.error);
        }

        const pagePath = UploadPagePath.forRequest(request.id).toString();
        const expiresAt = new Date(request.expiresAt);
        return Result.ok({
            id: request.id,
            url: adminUrl.join(pagePath),
            expiresAt: expiresAt.toISOString()
        });
    }
}

export const RequestFileUploadUseCase = UseCaseAbstraction.createImplementation({
    implementation: RequestFileUploadUseCaseImpl,
    dependencies: [
        IdentityContext,
        TenantContext,
        PublicUrls,
        CreateFileUploadRequestUseCase,
        ListFileUploadRequestsUseCase
    ]
});
