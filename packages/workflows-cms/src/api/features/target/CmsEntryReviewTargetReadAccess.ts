import type { CmsGroup } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import { ModelAccessGuard } from "@webiny/api-headless-cms/features/contentModel/ModelAccessGuard/index.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { ROOT_FOLDER } from "@webiny/api-headless-cms/constants.js";
import { ReviewTargetReadAccess } from "@webiny/workflows/api/features/review/ReviewTargetReadAccess/index.js";
import { CandidateReadAccess } from "@webiny/workflows/api/features/identity/CandidateReadAccess/index.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";
import { CmsEntryTargetReader } from "./CmsEntryTargetReader/index.js";
import { CmsEntryAccess } from "./CmsEntryAccess/index.js";
import { CmsModelGroupService } from "./CmsModelGroupService/index.js";
import { CandidateFolderReadRules } from "@webiny/workflows/api/features/identity/CandidateFolderReadRules/index.js";
import type { FolderReadRule } from "@webiny/workflows/api/features/identity/FolderReadRule.js";

interface CandidateReadSubject {
    check: (folderRule: FolderReadRule | undefined) => Promise<boolean>;
    folderId: string | null;
    model: Pick<CmsModel, "modelId">;
}

class CmsEntryReviewTargetReadAccessImpl implements ReviewTargetReadAccess.Interface {
    public constructor(
        private targets: CmsEntryTargetReader.Interface,
        private access: CmsEntryAccess.Interface,
        private candidates: CandidateReadAccess.Interface,
        private getModel: GetModelUseCase.Interface,
        private modelGroups: CmsModelGroupService.Interface,
        private folderRules: CandidateFolderReadRules.Interface,
        private modelAccessGuards: ModelAccessGuard.Interface[]
    ) {}

    public canHandle(model: string): boolean {
        return CmsNamespace.parse(model) !== null;
    }

    public async canCurrentIdentityRead(params: ReviewTargetReadAccess.Target): Promise<boolean> {
        const target = await this.targets.read({
            model: params.model,
            targetRevisionId: params.targetRevisionId
        });
        const isReviewTarget = target?.entry.entryId === params.targetId;
        return !!target && isReviewTarget && (await this.access.canRead(target));
    }

    public async filterReadableUsers(
        params: ReviewTargetReadAccess.UsersParams
    ): Promise<string[]> {
        if (params.users.length === 0) {
            return [];
        }
        let subject: CandidateReadSubject | null;
        try {
            subject = await this.readSubject(params);
        } catch {
            return [];
        }
        if (!subject) {
            return [];
        }
        const { check, folderId, model } = subject;
        let folderRule: FolderReadRule | undefined;
        if (folderId && folderId !== ROOT_FOLDER) {
            folderRule = this.folderRules.create({ folderId, users: params.users });
        }

        const isGuarded = this.modelAccessGuards.some(guard => guard.canHandle(model));

        return this.candidates.filterReadable({
            users: params.users,
            check: () => check(folderRule),
            limit: params.limit,
            folderRule,
            teamCheck: !isGuarded
        });
    }

    private async readSubject(
        params: ReviewTargetReadAccess.UsersParams
    ): Promise<CandidateReadSubject | null> {
        if (params.read.type === "target") {
            const { targetId } = params.read;
            const target = await this.targets.read({
                model: params.model,
                targetRevisionId: params.read.targetRevisionId
            });
            if (!target || target.entry.entryId !== targetId) {
                return null;
            }
            return {
                check: folderRule => this.access.canRead(target, folderRule),
                folderId: target.entry.location?.folderId ?? null,
                model: target.model
            };
        }

        const modelId = CmsNamespace.parse(params.model)?.modelId ?? null;
        if (!modelId) {
            return null;
        }
        const modelResult = await this.getModel.execute(modelId);
        if (modelResult.isFail() || modelResult.value.isPrivate) {
            return null;
        }
        const groupResult = await this.modelGroups.getGroup(modelResult.value);
        if (groupResult.isFail()) {
            return null;
        }
        const model: CmsModel = modelResult.value;
        const group: CmsGroup = groupResult.value;
        const { folderId } = params.read;
        return {
            check: folderRule =>
                this.access.canReadInFolder({ model, group, folderId, folderRule }),
            folderId,
            model
        };
    }
}

export const CmsEntryReviewTargetReadAccess = ReviewTargetReadAccess.createImplementation({
    implementation: CmsEntryReviewTargetReadAccessImpl,
    dependencies: [
        CmsEntryTargetReader,
        CmsEntryAccess,
        CandidateReadAccess,
        GetModelUseCase,
        CmsModelGroupService,
        CandidateFolderReadRules,
        [ModelAccessGuard, { multiple: true }]
    ]
});
