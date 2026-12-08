import { computed } from "mobx";
import { makeAutoObservable } from "mobx";
import { runInAction } from "mobx";
import type { CmsContentEntry } from "~/types.js";
import type { CmsContentEntryRevision } from "~/types.js";
import { Confirmation } from "@webiny/app-admin/features/confirmation/abstractions.js";
import { ListRevisionsUseCase } from "~/features/contentEntry/listRevisions/abstractions.js";
import { CreateRevisionFromUseCase } from "~/features/contentEntry/createRevisionFrom/abstractions.js";
import { DeleteEntryRevisionUseCase } from "~/features/contentEntry/deleteEntryRevision/abstractions.js";
import { PublishEntryUseCase } from "~/features/contentEntry/publishEntry/abstractions.js";
import { UnpublishEntryUseCase } from "~/features/contentEntry/unpublishEntry/abstractions.js";
import { UpdateRevisionDescriptionUseCase } from "~/features/contentEntry/updateRevisionDescription/abstractions.js";
import { CmsModelContext } from "~/features/contentEntry/abstractions.js";
import { IdentityContext } from "@webiny/app-admin/features/security/IdentityContext/abstractions.js";
import { checkCmsPermission } from "~/domain/permissions/checkCmsPermission.js";
import { RevisionsListPresenter as Abstraction } from "./abstractions.js";
import type { IRevisionsListItemViewModel } from "./abstractions.js";
import type { IRevisionsListPresenter } from "./abstractions.js";
import type { IRevisionsListViewModel } from "./abstractions.js";
import type { IUnpublishRevisionResult } from "./abstractions.js";

const ENTRY_PERMISSION = "cms.contentEntry";

export const PUBLISH_REVISION_DIALOG = "publish-entry";
export const UNPUBLISH_REVISION_DIALOG = "unpublish-entry";
export const EDIT_REVISION_NOTE_DIALOG = "edit-revision-note";
export const DELETE_REVISION_DIALOG = "delete-revision";

class RevisionsListPresenterImpl implements IRevisionsListPresenter {
    private loading = false;
    private revisions: CmsContentEntryRevision[] = [];
    private visible = false;
    private entryId: string | null = null;

    constructor(
        private modelAccessor: CmsModelContext.Interface,
        private listRevisionsUseCase: ListRevisionsUseCase.Interface,
        private createRevisionFromUseCase: CreateRevisionFromUseCase.Interface,
        private deleteEntryRevisionUseCase: DeleteEntryRevisionUseCase.Interface,
        private publishEntryUseCase: PublishEntryUseCase.Interface,
        private unpublishEntryUseCase: UnpublishEntryUseCase.Interface,
        private updateRevisionDescriptionUseCase: UpdateRevisionDescriptionUseCase.Interface,
        private confirmation: Confirmation.Interface,
        private identityContext: IdentityContext.Interface
    ) {
        makeAutoObservable<
            RevisionsListPresenterImpl,
            | "modelAccessor"
            | "listRevisionsUseCase"
            | "createRevisionFromUseCase"
            | "deleteEntryRevisionUseCase"
            | "publishEntryUseCase"
            | "unpublishEntryUseCase"
            | "updateRevisionDescriptionUseCase"
            | "confirmation"
            | "identityContext"
            | "entryId"
        >(this, {
            modelAccessor: false,
            listRevisionsUseCase: false,
            createRevisionFromUseCase: false,
            deleteEntryRevisionUseCase: false,
            publishEntryUseCase: false,
            unpublishEntryUseCase: false,
            updateRevisionDescriptionUseCase: false,
            confirmation: false,
            identityContext: false,
            entryId: false,
            vm: computed
        });
    }

    private get model() {
        return this.modelAccessor.getModel();
    }

    get vm(): IRevisionsListViewModel {
        return {
            loading: this.loading,
            revisions: this.revisions,
            items: this.revisions.map(revision => this.getItemVm(revision)),
            visible: this.visible
        };
    }

    private getItemVm(revision: CmsContentEntryRevision): IRevisionsListItemViewModel {
        const isPublished = revision.meta.status === "published";
        return {
            revision,
            canPublish: !isPublished && this.hasPublishingRight("p"),
            canUnpublish: isPublished && this.hasPublishingRight("u")
        };
    }

    // The `usePermission` check of the content entry permission, scoped to the current model.
    private hasPublishingRight(right: "p" | "u"): boolean {
        return checkCmsPermission({
            identity: this.identityContext.getIdentity(),
            modelId: this.model.modelId,
            permissionName: ENTRY_PERMISSION,
            check: permission => !!permission.pw?.includes(right)
        });
    }

    async init(entryId: string): Promise<void> {
        this.loading = true;
        this.entryId = entryId;

        const result = await this.listRevisionsUseCase.execute({
            model: this.model,
            entryId
        });

        runInAction(() => {
            // A failure is silent: revisions are supplementary.
            if (result.isOk()) {
                this.revisions = result.value;
            }
            this.loading = false;
        });
    }

    show(): void {
        this.visible = true;
    }

    hide(): void {
        this.visible = false;
    }

    async createRevision(revisionId: string): Promise<CmsContentEntry | null> {
        this.loading = true;

        try {
            const result = await this.createRevisionFromUseCase.execute({
                model: this.model,
                revisionId
            });

            if (result.isFail()) {
                return null;
            }

            await this.refreshRevisions(revisionId);

            return result.value;
        } finally {
            runInAction(() => {
                this.loading = false;
            });
        }
    }

    async publishRevision(revisionId: string): Promise<boolean> {
        const result = await this.confirmation.confirm<{ revisionDescription: string }>(
            PUBLISH_REVISION_DIALOG,
            { entry: { meta: { title: "" } } }
        );

        if (result === false) {
            return false;
        }

        runInAction(() => {
            this.loading = true;
        });

        try {
            if (result?.revisionDescription) {
                const descriptionResult = await this.updateRevisionDescriptionUseCase.execute({
                    model: this.model,
                    id: revisionId,
                    revisionDescription: result.revisionDescription
                });

                if (descriptionResult.isFail()) {
                    return false;
                }
            }

            const publishResult = await this.publishEntryUseCase.execute({
                model: this.model,
                revisionId
            });

            if (publishResult.isFail()) {
                return false;
            }

            await this.refreshRevisions(revisionId);

            return true;
        } finally {
            runInAction(() => {
                this.loading = false;
            });
        }
    }

    async unpublishRevision(revisionId: string): Promise<IUnpublishRevisionResult> {
        const confirmed = await this.confirmation.confirm(UNPUBLISH_REVISION_DIALOG, {
            revisionId
        });

        if (confirmed === false) {
            return { unpublished: false, error: null };
        }

        runInAction(() => {
            this.loading = true;
        });

        try {
            const result = await this.unpublishEntryUseCase.execute({
                model: this.model,
                revisionId
            });

            if (result.isFail()) {
                return { unpublished: false, error: result.error.message };
            }

            await this.refreshRevisions(revisionId);

            return { unpublished: true, error: null };
        } finally {
            runInAction(() => {
                this.loading = false;
            });
        }
    }

    async updateRevisionNote(revisionId: string, currentDescription: string): Promise<boolean> {
        const result = await this.confirmation.confirm<{ revisionDescription: string }>(
            EDIT_REVISION_NOTE_DIALOG,
            { revisionDescription: currentDescription }
        );

        if (result === false) {
            return false;
        }

        runInAction(() => {
            this.loading = true;
        });

        try {
            const updateResult = await this.updateRevisionDescriptionUseCase.execute({
                model: this.model,
                id: revisionId,
                revisionDescription: result.revisionDescription
            });

            if (updateResult.isFail()) {
                return false;
            }

            await this.refreshRevisions(revisionId);

            return true;
        } finally {
            runInAction(() => {
                this.loading = false;
            });
        }
    }

    async deleteRevision(revisionId: string): Promise<boolean> {
        // A real confirm resolves undefined (the dialog passes no data); only a cancel resolves false.
        const confirmed = await this.confirmation.confirm(DELETE_REVISION_DIALOG, { revisionId });

        if (confirmed === false) {
            return false;
        }

        runInAction(() => {
            this.loading = true;
        });

        try {
            const result = await this.deleteEntryRevisionUseCase.execute({
                model: this.model,
                revisionId
            });

            // Also a failure when a decorator's warning was dismissed: nothing was deleted.
            if (result.isFail()) {
                return false;
            }

            await this.refreshRevisions(revisionId);

            return true;
        } finally {
            runInAction(() => {
                this.loading = false;
            });
        }
    }

    private async refreshRevisions(revisionId: string): Promise<void> {
        const entryId = this.entryId ?? revisionId.split("#")[0];

        const result = await this.listRevisionsUseCase.execute({
            model: this.model,
            entryId
        });

        // A failure is silent: revisions are supplementary.
        if (result.isFail()) {
            return;
        }

        runInAction(() => {
            this.revisions = result.value;
        });
    }

    dispose(): void {
        this.revisions = [];
        this.visible = false;
        this.loading = false;
        this.entryId = null;
    }
}

export const RevisionsListPresenter = Abstraction.createImplementation({
    implementation: RevisionsListPresenterImpl,
    dependencies: [
        CmsModelContext,
        ListRevisionsUseCase,
        CreateRevisionFromUseCase,
        DeleteEntryRevisionUseCase,
        PublishEntryUseCase,
        UnpublishEntryUseCase,
        UpdateRevisionDescriptionUseCase,
        Confirmation,
        IdentityContext
    ]
});
