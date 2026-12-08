import { makeAutoObservable } from "mobx";
import { toJS } from "mobx";
import { NotificationsPresenter as PresenterAbstraction } from "./abstractions.js";
import type { NotificationsTab } from "./abstractions.js";
import { ListNotificationsUseCase } from "~/admin/features/listNotifications/abstractions.js";
import { GetNotificationCountsUseCase } from "~/admin/features/getNotificationCounts/abstractions.js";
import { MarkNotificationReadUseCase } from "~/admin/features/markNotificationRead/abstractions.js";
import { MarkAllNotificationsReadUseCase } from "~/admin/features/markAllNotificationsRead/abstractions.js";
import { ArchiveNotificationUseCase } from "~/admin/features/archiveNotification/abstractions.js";
import { UnarchiveNotificationUseCase } from "~/admin/features/unarchiveNotification/abstractions.js";
import type { Notification } from "~/admin/types.js";
import type { NotificationCounts } from "~/admin/types.js";

const EMPTY_COUNTS: NotificationCounts = { inbox: 0, archive: 0, unread: 0 };

class NotificationsPresenterImpl implements PresenterAbstraction.Interface {
    private open = false;
    private loading = false;
    private error: string | null = null;
    private tab: NotificationsTab = "inbox";
    private unreadOnly = false;
    private counts: NotificationCounts = EMPTY_COUNTS;
    private items: Notification[] = [];
    private loaded = false;
    private latestRequestId = 0;
    /** Last list loaded per tab and filter, so switching back doesn't start from empty. */
    private cache = new Map<string, Notification[]>();

    constructor(
        private listNotifications: ListNotificationsUseCase.Interface,
        private getNotificationCounts: GetNotificationCountsUseCase.Interface,
        private markNotificationRead: MarkNotificationReadUseCase.Interface,
        private markAllNotificationsRead: MarkAllNotificationsReadUseCase.Interface,
        private archiveNotification: ArchiveNotificationUseCase.Interface,
        private unarchiveNotification: UnarchiveNotificationUseCase.Interface
    ) {
        makeAutoObservable<
            NotificationsPresenterImpl,
            | "listNotifications"
            | "getNotificationCounts"
            | "markNotificationRead"
            | "markAllNotificationsRead"
            | "archiveNotification"
            | "unarchiveNotification"
            | "latestRequestId"
            | "cache"
        >(this, {
            listNotifications: false,
            getNotificationCounts: false,
            markNotificationRead: false,
            markAllNotificationsRead: false,
            archiveNotification: false,
            unarchiveNotification: false,
            latestRequestId: false,
            cache: false
        });
    }

    get vm(): PresenterAbstraction.ViewModel {
        return {
            open: this.open,
            loading: this.loading,
            error: this.error,
            tab: this.tab,
            unreadOnly: this.unreadOnly,
            counts: toJS(this.counts),
            items: toJS(this.items)
        };
    }

    async init() {
        if (this.loaded) {
            return;
        }
        this.loaded = true;
        // Nothing pushes new notifications to the browser, so catch up when the user comes back.
        if (typeof window !== "undefined") {
            window.addEventListener("focus", this.onWindowFocus);
        }
        await this.refreshCounts();
    }

    openPanel() {
        this.open = true;
        this.showCurrentView();
        void this.refreshCounts();
    }

    private onWindowFocus = () => {
        void this.refreshCounts();
        if (this.open) {
            void this.loadItems({ showLoading: false });
        }
    };

    closePanel() {
        this.open = false;
    }

    togglePanel() {
        this.open ? this.closePanel() : this.openPanel();
    }

    setTab(tab: NotificationsTab) {
        this.tab = tab;
        this.showCurrentView();
    }

    setUnreadOnly(value: boolean) {
        this.unreadOnly = value;
        this.showCurrentView();
    }

    async reload() {
        await this.loadItems({ showLoading: true });
    }

    private get viewKey() {
        return `${this.tab}:${this.unreadOnly}`;
    }

    /**
     * Shows the last list loaded for the current tab and filter straight away and updates it in
     * the background. The loading state only appears the first time a view is opened.
     */
    private showCurrentView() {
        const cached = this.cache.get(this.viewKey);
        if (cached) {
            this.items = cached;
            void this.loadItems({ showLoading: false });
            return;
        }
        this.items = [];
        void this.loadItems({ showLoading: true });
    }

    /**
     * After mark read or archive, other views may hold stale lists (an archived item still in
     * Inbox), so drop them; they load fresh the next time they're opened.
     */
    private forgetOtherViews() {
        const current = this.cache.get(this.viewKey);
        this.cache.clear();
        if (current) {
            this.cache.set(this.viewKey, current);
        }
    }

    private async loadItems({ showLoading }: { showLoading: boolean }) {
        const key = this.viewKey;
        const archived = this.tab === "archive";
        const unreadOnly = this.unreadOnly;
        // Switching tabs or filters quickly can leave an older request still in flight; it may
        // fill its own view's cache, but only the latest request writes the visible list.
        const requestId = ++this.latestRequestId;
        this.startLoading(showLoading);
        const result = await this.listNotifications.execute({
            archived,
            read: unreadOnly ? false : undefined,
            limit: 50
        });
        if (result.isFail()) {
            if (requestId !== this.latestRequestId) {
                return;
            }
            this.failLoading(result.error.message);
            return;
        }
        this.storeItems(key, result.value.items, requestId);
    }

    async refresh() {
        await Promise.all([this.reload(), this.refreshCounts()]);
    }

    async markRead(id: string) {
        const result = await this.markNotificationRead.execute({ id });
        if (result.isFail()) {
            throw result.error;
        }
        this.forgetOtherViews();
        await Promise.all([this.loadItems({ showLoading: false }), this.refreshCounts()]);
    }

    async markAllRead() {
        const result = await this.markAllNotificationsRead.execute();
        if (result.isFail()) {
            throw result.error;
        }
        this.forgetOtherViews();
        await Promise.all([this.loadItems({ showLoading: false }), this.refreshCounts()]);
    }

    async archive(id: string) {
        const notification = this.items.find(item => item.id === id);
        const result = notification?.archived
            ? await this.unarchiveNotification.execute({ id })
            : await this.archiveNotification.execute({ id });
        if (result.isFail()) {
            throw result.error;
        }
        this.forgetOtherViews();
        await Promise.all([this.loadItems({ showLoading: false }), this.refreshCounts()]);
    }

    private async refreshCounts() {
        const result = await this.getNotificationCounts.execute();
        // Best-effort: on failure, the last counts stay.
        if (result.isOk()) {
            this.setCounts(result.value);
        }
    }

    /*
     * State changes that happen after an `await` go through these methods. makeAutoObservable makes
     * each of them an action, so the change runs inside one even though the caller has already
     * left its own action.
     */
    private startLoading(showLoading: boolean) {
        // Set either way: an older request that showed the loading state won't clear it, because
        // it's no longer the latest.
        this.loading = showLoading;
        this.error = null;
    }

    private storeItems(key: string, items: Notification[], requestId: number) {
        this.cache.set(key, items);
        if (requestId === this.latestRequestId) {
            this.items = items;
            this.loading = false;
        }
    }

    private failLoading(error: string) {
        this.error = error;
        this.loading = false;
    }

    private setCounts(counts: NotificationCounts) {
        this.counts = counts;
    }
}

export const NotificationsPresenter = PresenterAbstraction.createImplementation({
    implementation: NotificationsPresenterImpl,
    dependencies: [
        ListNotificationsUseCase,
        GetNotificationCountsUseCase,
        MarkNotificationReadUseCase,
        MarkAllNotificationsReadUseCase,
        ArchiveNotificationUseCase,
        UnarchiveNotificationUseCase
    ]
});
