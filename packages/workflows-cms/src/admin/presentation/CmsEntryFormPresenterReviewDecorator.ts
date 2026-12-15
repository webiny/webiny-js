import { computed } from "mobx";
import { makeAutoObservable } from "mobx";
import { reaction } from "mobx";
import { ContentEntryFormPresenter } from "@webiny/app-headless-cms/presentation/contentEntries/form/abstractions.js";
import { CmsEntryReview } from "~/admin/features/editorReview/abstractions.js";
import { CmsEntryReviewContext } from "~/admin/presentation/CmsEntryReviewContext.js";
import { CmsEntryContentReloader } from "~/admin/presentation/CmsEntryContentReloader.js";
import { CmsEntryUnsavedChanges } from "~/admin/presentation/CmsEntryUnsavedChanges.js";
import { ReviewableModel } from "~/admin/utils/ReviewableModel.js";

type ReviewPhase = "idle" | "loading" | "tracking";

interface SaveRevisionOptions {
    skipValidation?: boolean;
}

class CmsEntryFormPresenterWithReview implements ContentEntryFormPresenter.Interface {
    private phase: ReviewPhase = "idle";
    private revisionId: string | null = null;
    private stopWatchingCanSave: (() => void) | null = null;

    constructor(
        private readonly session: CmsEntryReview.Interface,
        private readonly original: ContentEntryFormPresenter.Interface
    ) {
        makeAutoObservable<
            CmsEntryFormPresenterWithReview,
            "session" | "original" | "stopWatchingCanSave"
        >(this, {
            session: false,
            original: false,
            stopWatchingCanSave: false,
            vm: computed
        });
    }

    get vm(): ContentEntryFormPresenter.ViewModel {
        const base = this.original.vm;

        if (this.phase === "idle") {
            return base;
        }

        if (this.phase === "loading") {
            return { ...base, canSave: false, canCreateNewRevision: false, canPublish: false };
        }

        const review = this.session.presenter.vm;

        return {
            ...base,
            canSave: base.canSave && review.allowsEditing,
            canCreateNewRevision: base.canCreateNewRevision && review.allowsEditing,
            canPublish: base.canPublish && review.allowsPublishing
        };
    }

    async loadRevision(id: string): Promise<void> {
        const model = this.original.vm.model;

        if (!ReviewableModel.from(model).isReviewable()) {
            this.setPhase("idle", null);
            await this.original.loadRevision(id);
            return;
        }

        this.setPhase("loading", id);

        try {
            await this.original.loadRevision(id);
        } catch (error) {
            this.setPhase("idle", null);
            throw error;
        }

        if (this.phase !== "loading" || this.revisionId !== id) {
            return;
        }

        const entry = this.original.vm.entry;

        if (!entry) {
            this.setPhase("idle", null);
            return;
        }

        this.setPhase("tracking", entry.id);

        const contentReloader = new CmsEntryContentReloader(this.original, entry.id);
        const unsavedChanges = new CmsEntryUnsavedChanges(this.original);
        const params = CmsEntryReviewContext.initParams({
            model,
            entry,
            canRequest: this.original.vm.canSave,
            contentReloader,
            unsavedChanges
        });

        await this.session.presenter.init(params);
    }

    async saveRevision(options?: SaveRevisionOptions): Promise<boolean> {
        if (this.phase === "idle") {
            const saved = await this.original.saveRevision(options);
            const entry = this.original.vm.entry;
            const model = this.original.vm.model;

            if (!saved || !entry || !ReviewableModel.from(model).isReviewable()) {
                return saved;
            }

            this.setPhase("tracking", entry.id);

            const contentReloader = new CmsEntryContentReloader(this.original, entry.id);
            const unsavedChanges = new CmsEntryUnsavedChanges(this.original);
            const params = CmsEntryReviewContext.initParams({
                model,
                entry,
                canRequest: this.original.vm.canSave,
                contentReloader,
                unsavedChanges
            });

            await this.session.presenter.init(params);

            return saved;
        }

        if (this.phase === "loading") {
            return false;
        }

        const review = this.session.presenter.vm;

        if (!review.allowsEditing) {
            const entry = this.original.vm.entry;
            const isCleanDraft = entry !== null && !entry.meta.locked && !this.original.vm.isDirty;

            return review.allowsPublishing && isCleanDraft;
        }

        const saved = await this.original.saveRevision(options);
        const entry = this.original.vm.entry;

        if (!saved || !entry) {
            return saved;
        }

        const model = this.original.vm.model;
        const canRequest = this.original.vm.canSave;

        if (entry.id === this.revisionId) {
            const context = CmsEntryReviewContext.of(model, entry, canRequest);
            this.session.presenter.setContext(context);
            return saved;
        }

        this.setPhase("tracking", entry.id);

        const contentReloader = new CmsEntryContentReloader(this.original, entry.id);
        const unsavedChanges = new CmsEntryUnsavedChanges(this.original);
        const params = CmsEntryReviewContext.initParams({
            model,
            entry,
            canRequest,
            contentReloader,
            unsavedChanges
        });

        await this.session.presenter.init(params);

        return saved;
    }

    async publishRevision(): Promise<boolean> {
        if (this.phase === "idle") {
            return this.original.publishRevision();
        }

        if (this.phase === "loading" || !this.session.presenter.vm.allowsPublishing) {
            return false;
        }

        const wasForced = this.session.presenter.vm.isForcePublish;
        const published = await this.original.publishRevision();
        const entry = this.original.vm.entry;

        if (published && entry) {
            const context = CmsEntryReviewContext.of(
                this.original.vm.model,
                entry,
                this.original.vm.canSave
            );
            this.session.presenter.setContext(context);

            if (wasForced) {
                await this.session.presenter.refresh();
            }
        }

        return published;
    }

    async unpublishRevision(): Promise<boolean> {
        const unpublished = await this.original.unpublishRevision();
        const entry = this.original.vm.entry;

        if (unpublished && entry && this.phase === "tracking") {
            const context = CmsEntryReviewContext.of(
                this.original.vm.model,
                entry,
                this.original.vm.canSave
            );
            this.session.presenter.setContext(context);
        }

        return unpublished;
    }

    deleteEntry(): Promise<boolean> {
        return this.original.deleteEntry();
    }

    setFolderId(folderId: string | null): void {
        this.original.setFolderId(folderId);
    }

    newEntry(initialValues?: Record<string, unknown>): void {
        this.setPhase("idle", null);
        this.original.newEntry(initialValues);
    }

    patchEntryMeta(
        meta: Parameters<ContentEntryFormPresenter.Interface["patchEntryMeta"]>[0]
    ): void {
        this.original.patchEntryMeta(meta);
    }

    reset(): void {
        this.original.reset();
        this.session.presenter.dispose();
        this.setPhase("idle", null);
    }

    private setPhase(phase: ReviewPhase, revisionId: string | null): void {
        this.phase = phase;
        this.revisionId = revisionId;

        this.stopWatchingCanSave?.();
        this.stopWatchingCanSave = null;

        if (phase === "tracking") {
            this.stopWatchingCanSave = reaction(
                () => this.original.vm.canSave,
                canSave => this.refreshReviewContext(canSave)
            );
        }
    }

    private refreshReviewContext(canSave: boolean): void {
        const entry = this.original.vm.entry;
        const model = this.original.vm.model;

        if (!entry) {
            return;
        }

        const context = CmsEntryReviewContext.of(model, entry, canSave);
        this.session.presenter.setContext(context);
    }
}

export const CmsEntryFormPresenterReviewDecorator = ContentEntryFormPresenter.createDecorator({
    decorator: CmsEntryFormPresenterWithReview,
    dependencies: [CmsEntryReview]
});
