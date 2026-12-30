import { makeAutoObservable, toJS } from "mobx";
import { CommentsPresenter as PresenterAbstraction } from "./abstractions.js";
import type { ICreateThreadParams } from "./abstractions.js";
import type { CommentsView } from "./abstractions.js";
import { ListThreadsUseCase } from "~/admin/features/listThreads/abstractions.js";
import { CreateThreadUseCase } from "~/admin/features/createThread/abstractions.js";
import { ReplyToThreadUseCase } from "~/admin/features/replyToThread/abstractions.js";
import { ResolveThreadUseCase } from "~/admin/features/resolveThread/abstractions.js";
import { ReopenThreadUseCase } from "~/admin/features/reopenThread/abstractions.js";
import { DeleteThreadUseCase } from "~/admin/features/deleteThread/abstractions.js";
import { UpdateMessageUseCase } from "~/admin/features/updateMessage/abstractions.js";
import { DeleteMessageUseCase } from "~/admin/features/deleteMessage/abstractions.js";
import { ListMentionableUsersUseCase } from "~/admin/features/listMentionableUsers/abstractions.js";
import { CONTENT_TYPE_CMS_ENTRY } from "~/admin/constants.js";
import type { CollabThread, CollabUser } from "~/admin/types.js";

const fieldSummary = (count: number): string => {
    if (count === 0) {
        return "";
    }
    return `across ${count} ${count === 1 ? "field" : "fields"}`;
};

class CommentsPresenterImpl implements PresenterAbstraction.Interface {
    private contentId: string | null = null;
    private loadedContentId: string | null = null;
    private threads: CollabThread[] = [];
    private loading = false;
    private error: string | null = null;
    private isOpen = false;
    private activeLocator: string | null = null;
    private filterLocator: string | null = null;
    private highlightThreadId: string | null = null;
    private view: CommentsView = "open";
    private users: CollabUser[] = [];
    // Composer draft state lives on the presenter so the React composer stays a thin view.
    private composerBody = "";
    private composerMentions: string[] = [];
    private composerSubmitting = false;

    constructor(
        private listThreads: ListThreadsUseCase.Interface,
        private createThreadUseCase: CreateThreadUseCase.Interface,
        private replyToThread: ReplyToThreadUseCase.Interface,
        private resolveThread: ResolveThreadUseCase.Interface,
        private reopenThread: ReopenThreadUseCase.Interface,
        private deleteThread: DeleteThreadUseCase.Interface,
        private updateMessage: UpdateMessageUseCase.Interface,
        private deleteMessageUseCase: DeleteMessageUseCase.Interface,
        private listMentionableUsers: ListMentionableUsersUseCase.Interface
    ) {
        makeAutoObservable<
            CommentsPresenterImpl,
            | "listThreads"
            | "createThreadUseCase"
            | "replyToThread"
            | "resolveThread"
            | "reopenThread"
            | "deleteThread"
            | "updateMessage"
            | "deleteMessageUseCase"
            | "listMentionableUsers"
        >(this, {
            listThreads: false,
            createThreadUseCase: false,
            replyToThread: false,
            resolveThread: false,
            reopenThread: false,
            deleteThread: false,
            updateMessage: false,
            deleteMessageUseCase: false,
            listMentionableUsers: false
        });
    }

    openPanel(locator?: string) {
        this.isOpen = true;
        // No locator => entry-level (unanchored) comment.
        this.activeLocator = locator ?? null;
        // A general open (or "add comment" on a field) shows all threads.
        this.filterLocator = null;
        this.view = "open";
    }

    closePanel() {
        this.isOpen = false;
        this.filterLocator = null;
    }

    togglePanel() {
        this.isOpen = !this.isOpen;
        this.filterLocator = null;
    }

    openForField(locator: string) {
        this.isOpen = true;
        this.filterLocator = locator;
        this.activeLocator = locator;
    }

    toggleField(locator: string) {
        if (this.isOpen && this.filterLocator === locator) {
            this.closePanel();
            return;
        }
        this.openForField(locator);
    }

    clearFieldFilter() {
        this.filterLocator = null;
    }

    setView(view: CommentsView) {
        this.view = view;
    }

    setActiveLocator(locator: string | null) {
        this.activeLocator = locator;
    }

    openAndHighlight(threadId: string) {
        this.openPanel();
        this.highlightThreadId = threadId;
        this.showHighlightedThread();
    }

    clearHighlight() {
        this.highlightThreadId = null;
    }

    get vm(): PresenterAbstraction.ViewModel {
        // Soft-deleted threads are filtered out server-side, so everything here is live.
        const active = this.threads;
        const open = active.filter(thread => !thread.resolved && thread.anchor.exists);
        const outdated = active.filter(thread => !thread.resolved && !thread.anchor.exists);
        const resolved = active.filter(thread => thread.resolved);
        // Only field-anchored threads count toward "across N fields".
        const fields = new Set(open.filter(thread => thread.locator).map(thread => thread.locator));
        const threadCountByLocator: Record<string, number> = {};
        for (const thread of open) {
            threadCountByLocator[thread.locator] = (threadCountByLocator[thread.locator] ?? 0) + 1;
        }

        return {
            loading: this.loading,
            error: this.error,
            contentId: this.contentId,
            isOpen: this.isOpen,
            activeLocator: this.activeLocator,
            filterLocator: this.filterLocator,
            view: this.view,
            highlightThreadId: this.highlightThreadId,
            threads: toJS(open),
            outdatedThreads: toJS(outdated),
            resolvedThreads: toJS(resolved),
            unresolvedCount: open.length + outdated.length,
            fieldSummary: fieldSummary(fields.size),
            threadCountByLocator,
            openFieldLocator: this.isOpen ? this.filterLocator : null,
            mentionableUsers: toJS(this.users),
            composer: {
                body: this.composerBody,
                mentions: toJS(this.composerMentions),
                submitting: this.composerSubmitting
            }
        };
    }

    setComposerBody(body: string) {
        this.composerBody = body;
    }

    addComposerMention(userId: string) {
        if (!this.composerMentions.includes(userId)) {
            this.composerMentions.push(userId);
        }
    }

    resetComposer() {
        this.composerBody = "";
        this.composerMentions = [];
    }

    async submitComposer() {
        if (!this.composerBody.trim() || this.composerSubmitting) {
            return;
        }
        this.setComposerSubmitting(true);
        try {
            // Empty locator => entry-level (unanchored) comment.
            await this.createThread({
                locator: this.activeLocator ?? "",
                body: this.composerBody,
                mentions: toJS(this.composerMentions)
            });
            this.resetComposer();
        } finally {
            this.setComposerSubmitting(false);
        }
    }

    async init(contentId: string) {
        if (this.loadedContentId === contentId) {
            return;
        }
        this.setContentId(contentId);
        void this.loadUsers();
        await this.reload();
    }

    private async loadUsers() {
        if (this.users.length > 0) {
            return;
        }
        const result = await this.listMentionableUsers.execute();
        // Best-effort: on failure, mentions simply won't autocomplete.
        if (result.isOk()) {
            this.setUsers(result.value);
        }
    }

    async reload() {
        if (!this.contentId) {
            return;
        }
        this.startLoading();
        const result = await this.listThreads.execute({
            where: {
                contentType: CONTENT_TYPE_CMS_ENTRY,
                contentId: this.contentId
            }
        });
        if (result.isFail()) {
            console.error("[collaboration] failed to load comment threads", result.error);
            this.failLoading(result.error.message || "Failed to load comments.");
            return;
        }
        this.finishLoading(result.value.items);
    }

    async createThread(params: ICreateThreadParams) {
        if (!this.contentId) {
            return;
        }
        const result = await this.createThreadUseCase.execute({
            contentType: CONTENT_TYPE_CMS_ENTRY,
            contentId: this.contentId,
            locator: params.locator,
            type: params.type ?? "note",
            body: params.body,
            mentions: params.mentions
        });
        if (result.isFail()) {
            throw result.error;
        }
        this.prependThread(result.value);
    }

    async reply(threadId: string, body: string, mentions?: string[]) {
        const result = await this.replyToThread.execute({ threadId, body, mentions });
        if (result.isFail()) {
            throw result.error;
        }
        await this.reload();
    }

    /**
     * Owns reply validation + the reply use-case call. The reply input state stays local to the
     * thread card (a view concern), but the submit orchestration lives here.
     */
    async submitReply(threadId: string, body: string, mentions?: string[]) {
        if (!body.trim()) {
            return;
        }
        await this.reply(threadId, body, mentions);
    }

    async resolve(threadId: string) {
        const result = await this.resolveThread.execute({ id: threadId });
        if (result.isFail()) {
            throw result.error;
        }
        this.replaceThread(result.value);
    }

    async reopen(threadId: string) {
        const result = await this.reopenThread.execute({ id: threadId });
        if (result.isFail()) {
            throw result.error;
        }
        this.replaceThread(result.value);
    }

    async remove(threadId: string) {
        const result = await this.deleteThread.execute({ id: threadId });
        if (result.isFail()) {
            throw result.error;
        }
        this.removeThread(threadId);
    }

    async editMessage(threadId: string, messageId: string, body: string) {
        const result = await this.updateMessage.execute({ threadId, messageId, body });
        if (result.isFail()) {
            throw result.error;
        }
        await this.reload();
    }

    /**
     * Owns message-edit validation + the edit use-case call. The edit draft state stays local to
     * the message component (a view concern), but the submit orchestration lives here.
     */
    async submitMessageEdit(threadId: string, messageId: string, body: string) {
        if (!body.trim()) {
            return;
        }
        await this.editMessage(threadId, messageId, body);
    }

    async deleteMessage(threadId: string, messageId: string) {
        const result = await this.deleteMessageUseCase.execute({ threadId, messageId });
        if (result.isFail()) {
            throw result.error;
        }
        await this.reload();
    }

    /*
     * State changes that happen after an `await` go through these methods. makeAutoObservable makes
     * each of them an action, so the change runs inside one even though the caller has already
     * left its own action.
     */
    private setComposerSubmitting(submitting: boolean) {
        this.composerSubmitting = submitting;
    }

    private setContentId(contentId: string) {
        this.contentId = contentId;
        this.loadedContentId = contentId;
    }

    private setUsers(users: CollabUser[]) {
        this.users = users;
    }

    private startLoading() {
        this.loading = true;
        this.error = null;
    }

    private finishLoading(threads: CollabThread[]) {
        this.threads = threads;
        this.loading = false;
        this.showHighlightedThread();
    }

    // A linked thread that is resolved only shows in the resolved view, so switch to it.
    private showHighlightedThread() {
        const thread = this.threads.find(thread => thread.id === this.highlightThreadId);
        if (thread?.resolved) {
            this.view = "resolved";
        }
    }

    private failLoading(error: string) {
        this.error = error;
        this.loading = false;
    }

    private prependThread(thread: CollabThread) {
        this.threads = [thread, ...this.threads];
    }

    private removeThread(threadId: string) {
        this.threads = this.threads.filter(thread => thread.id !== threadId);
    }

    private replaceThread(updated: CollabThread) {
        this.threads = this.threads.map(thread => (thread.id === updated.id ? updated : thread));
    }
}

export const CommentsPresenter = PresenterAbstraction.createImplementation({
    implementation: CommentsPresenterImpl,
    dependencies: [
        ListThreadsUseCase,
        CreateThreadUseCase,
        ReplyToThreadUseCase,
        ResolveThreadUseCase,
        ReopenThreadUseCase,
        DeleteThreadUseCase,
        UpdateMessageUseCase,
        DeleteMessageUseCase,
        ListMentionableUsersUseCase
    ]
});
