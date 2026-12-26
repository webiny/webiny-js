import { ROOT_FOLDER } from "@webiny/api-website-builder/constants.js";
import { ReviewTargetReadAccess } from "@webiny/workflows/api/features/review/ReviewTargetReadAccess/index.js";
import { CandidateReadAccess } from "@webiny/workflows/api/features/identity/CandidateReadAccess/index.js";
import { CandidateFolderReadRules } from "@webiny/workflows/api/features/identity/CandidateFolderReadRules/index.js";
import type { FolderReadRule } from "@webiny/workflows/api/features/identity/FolderReadRule.js";
import { WB_PAGE_NAMESPACE } from "~/shared/WB_PAGE_NAMESPACE.js";
import { WbPageTargetReader } from "./WbPageTargetReader/index.js";
import { WbPageAccess } from "./WbPageAccess/index.js";

interface CandidateReadSubject {
    check: (folderRule: FolderReadRule | undefined) => Promise<boolean>;
    folderId: string | null;
}

class WbPageReviewTargetReadAccessImpl implements ReviewTargetReadAccess.Interface {
    public constructor(
        private targets: WbPageTargetReader.Interface,
        private access: WbPageAccess.Interface,
        private candidates: CandidateReadAccess.Interface,
        private folderRules: CandidateFolderReadRules.Interface
    ) {}

    public canHandle(model: string): boolean {
        return model === WB_PAGE_NAMESPACE;
    }

    public async canCurrentIdentityRead(params: ReviewTargetReadAccess.Target): Promise<boolean> {
        const target = await this.targets.read({
            model: params.model,
            targetRevisionId: params.targetRevisionId
        });
        const isReviewTarget = target?.page.entryId === params.targetId;
        return !!target && isReviewTarget && (await this.access.canRead(target));
    }

    public async filterReadableUsers(
        params: ReviewTargetReadAccess.UsersParams
    ): Promise<string[]> {
        if (params.users.length === 0 || params.model !== WB_PAGE_NAMESPACE) {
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
        const { check, folderId } = subject;
        let folderRule: FolderReadRule | undefined;
        if (folderId && folderId !== ROOT_FOLDER) {
            folderRule = this.folderRules.create({ folderId, users: params.users });
        }

        return this.candidates.filterReadable({
            users: params.users,
            check: () => check(folderRule),
            limit: params.limit,
            folderRule,
            teamCheck: true
        });
    }

    private async readSubject(
        params: ReviewTargetReadAccess.UsersParams
    ): Promise<CandidateReadSubject | null> {
        if (params.read.type === "folder") {
            const { folderId } = params.read;
            return {
                check: folderRule => this.access.canReadInFolder(folderId, folderRule),
                folderId
            };
        }
        const { targetId } = params.read;
        const target = await this.targets.read({
            model: params.model,
            targetRevisionId: params.read.targetRevisionId
        });
        if (!target || target.page.entryId !== targetId) {
            return null;
        }
        return {
            check: folderRule => this.access.canRead(target, folderRule),
            folderId: target.page.location.folderId ?? null
        };
    }
}

export const WbPageReviewTargetReadAccess = ReviewTargetReadAccess.createImplementation({
    implementation: WbPageReviewTargetReadAccessImpl,
    dependencies: [WbPageTargetReader, WbPageAccess, CandidateReadAccess, CandidateFolderReadRules]
});
