import { makeAutoObservable } from "mobx";
import { computed } from "mobx";
import { runInAction } from "mobx";
import { ListPresenter } from "@webiny/app-admin/presentation/listPresenter/abstractions.js";
import type { WebhookDelivery } from "~/admin/shared/types.js";
import type { WebhookEvent } from "~/admin/shared/types.js";
import { ListWebhookDeliveriesUseCase } from "~/admin/features/listWebhookDeliveries/abstractions.js";
import { ResendWebhookDeliveryUseCase } from "~/admin/features/resendWebhookDelivery/abstractions.js";
import { ListAvailableEventsUseCase } from "~/admin/features/listAvailableEvents/abstractions.js";
import { ListWebhooksUseCase } from "~/admin/features/ListWebhooks/abstractions.js";
import { WebhookDeliveriesDataSource } from "./WebhookDeliveriesDataSource.js";
import { WebhookDeliveriesPagePresenter as Abstraction } from "./abstractions.js";
import { type IWebhookDeliveriesPagePresenter } from "./abstractions.js";
import { type IWebhookDeliveriesPageViewModel } from "./abstractions.js";
import { type IDeliveryFilterOption } from "./abstractions.js";
import { type IDeliveryPageFilters } from "./abstractions.js";

type FilterOptions =
    | { events: WebhookEvent[]; webhooks: IDeliveryFilterOption[] }
    | { error: string };

const createEmptyFilters = (): IDeliveryPageFilters => {
    return {
        webhookId: null,
        app: null,
        entity: null,
        eventName: null,
        status: []
    };
};

class WebhookDeliveriesPagePresenterImpl implements IWebhookDeliveriesPagePresenter {
    private _availableEvents: WebhookEvent[] = [];
    private _availableWebhooks: IDeliveryFilterOption[] = [];
    private _filters: IDeliveryPageFilters = createEmptyFilters();
    private _resendingIds: Set<string> = new Set();
    private _loading = false;
    private _error: string | null = null;
    /** Bumped by every init and by dispose, so an init that resolves after either stops there. */
    private _initRun = 0;

    constructor(
        private readonly listPresenter: ListPresenter.Interface<WebhookDelivery>,
        private readonly listDeliveriesUseCase: ListWebhookDeliveriesUseCase.Interface,
        private readonly listAvailableEventsUseCase: ListAvailableEventsUseCase.Interface,
        private readonly resendDeliveryUseCase: ResendWebhookDeliveryUseCase.Interface,
        private readonly listWebhooksUseCase: ListWebhooksUseCase.Interface
    ) {
        makeAutoObservable<WebhookDeliveriesPagePresenterImpl, "_initRun">(this, {
            vm: computed,
            _initRun: false
        });
    }

    get vm(): IWebhookDeliveriesPageViewModel {
        return {
            availableWebhooks: this._availableWebhooks,
            availableApps: this._computeAvailableApps(),
            availableEntities: this._computeAvailableEntities(),
            availableEventNames: this._computeAvailableEventNames(),
            filters: { ...this._filters },
            hasFilters: this._hasFilters(),
            list: this.listPresenter.vm,
            resendingIds: new Set(this._resendingIds),
            loading: this._loading || this.listPresenter.vm.pagination.loading,
            error: this._error
        };
    }

    public async init(webhookId?: string): Promise<void> {
        const run = ++this._initRun;
        runInAction(() => {
            this._loading = true;
            this._error = null;
            if (webhookId) {
                this._filters = { ...this._filters, webhookId };
            }
        });
        const options = await this.loadFilterOptions();

        if (run !== this._initRun) {
            return;
        }
        this.applyFilterOptions(options);
        if ("error" in options) {
            // The page shows the error in place of the list, so there is no list to describe.
            this.listPresenter.dispose();
            return;
        }

        const dataSource = new WebhookDeliveriesDataSource(this.listDeliveriesUseCase);
        this.listPresenter.init({
            dataSource,
            initialSort: { field: "createdOn", direction: "DESC" },
            initialFilters: this._buildWhere(),
            limit: 20,
            itemLabel: { singular: "delivery", plural: "deliveries" },
            assistant: {
                view: () => "Webhook deliveries",
                rowTitle: delivery => `${delivery.eventType} (${delivery.status})`,
                details: () => this.describeForAssistant()
            }
        });
    }

    public dispose(): void {
        this._initRun++;
        this._loading = false;
        this._error = null;
        this.listPresenter.dispose();
    }

    /** Reads the filter options without writing state, so a run that was replaced can drop them. */
    private async loadFilterOptions(): Promise<FilterOptions> {
        const [eventsResult, webhooksResult] = await Promise.all([
            this.listAvailableEventsUseCase.execute(),
            this.listWebhooksUseCase.execute({ limit: 1000 })
        ]);
        if (eventsResult.isFail()) {
            return { error: eventsResult.error.message || "Failed to load data." };
        }
        if (webhooksResult.isFail()) {
            return { error: webhooksResult.error.message || "Failed to load data." };
        }
        const webhooks = webhooksResult.value.items.map(w => ({ value: w.id, label: w.name }));
        return { events: eventsResult.value, webhooks };
    }

    private applyFilterOptions(options: FilterOptions): void {
        this._loading = false;
        if ("error" in options) {
            this._error = options.error;
            return;
        }
        this._availableEvents = options.events;
        this._availableWebhooks = options.webhooks;
    }

    /** The webhook the deliveries are filtered to, if any. */
    private describeForAssistant(): Record<string, unknown> {
        const { webhookId } = this._filters;
        if (!webhookId) {
            return {};
        }
        const webhook = this._availableWebhooks.find(option => option.value === webhookId);
        return { webhookId, webhookName: webhook?.label ?? null };
    }

    public clearFilters(): void {
        this._filters = createEmptyFilters();
        this.listPresenter.actions.filter.clearAll();
    }

    public setWebhookFilter(webhookId: string | null): void {
        this._filters = { ...this._filters, webhookId };
        this._syncFilters();
    }

    public setAppFilter(app: string | null): void {
        this._filters = { ...this._filters, app, entity: null, eventName: null };
        this._syncFilters();
    }

    public setEntityFilter(entity: string | null): void {
        this._filters = { ...this._filters, entity, eventName: null };
        this._syncFilters();
    }

    public setEventFilter(eventName: string | null): void {
        this._filters = { ...this._filters, eventName };
        this._syncFilters();
    }

    public setStatusFilter(status: string[]): void {
        this._filters = { ...this._filters, status };
        this._syncFilters();
    }

    public async loadMore(): Promise<void> {
        await this.listPresenter.actions.loadMore();
    }

    public async resend(id: string): Promise<void> {
        runInAction(() => {
            this._resendingIds.add(id);
        });
        try {
            const result = await this.resendDeliveryUseCase.execute(id);
            if (result.isFail()) {
                throw result.error;
            }
            await this.listPresenter.actions.refresh();
        } finally {
            runInAction(() => {
                this._resendingIds.delete(id);
            });
        }
    }

    private _hasFilters(): boolean {
        return (
            this._filters.webhookId !== null ||
            this._filters.app !== null ||
            this._filters.entity !== null ||
            this._filters.eventName !== null ||
            this._filters.status.length > 0
        );
    }

    private _syncFilters(): void {
        const where = this._buildWhere();
        this.listPresenter.actions.filter.clearAll();
        for (const [key, value] of Object.entries(where)) {
            this.listPresenter.actions.filter.set(key, value);
        }
    }

    private _buildWhere(): Record<string, unknown> {
        const where: Record<string, unknown> = {};

        if (this._filters.webhookId) {
            where.webhookId_eq = this._filters.webhookId;
        }

        const { app, entity, eventName } = this._filters;

        if (app || entity || eventName) {
            const matching = this._availableEvents.filter(event => {
                if (app && event.app !== app) {
                    return false;
                }
                if (entity && event.entity !== entity) {
                    return false;
                }
                if (eventName && event.eventName !== eventName) {
                    return false;
                }
                return true;
            });
            if (matching.length > 0) {
                where.eventType_in = matching.map(e => e.eventName);
            }
        }

        if (this._filters.status.length > 0) {
            where.status_in = this._filters.status;
        }

        return where;
    }

    private _computeAvailableApps(): IDeliveryFilterOption[] {
        const seen = new Set<string>();
        const result: IDeliveryFilterOption[] = [];
        for (const event of this._availableEvents) {
            if (!seen.has(event.app)) {
                seen.add(event.app);
                result.push({ value: event.app, label: event.appLabel });
            }
        }
        return result;
    }

    private _computeAvailableEntities(): IDeliveryFilterOption[] {
        if (!this._filters.app) {
            return [];
        }
        const seen = new Set<string>();
        const result: IDeliveryFilterOption[] = [];
        for (const event of this._availableEvents) {
            if (event.app === this._filters.app && !seen.has(event.entity)) {
                seen.add(event.entity);
                result.push({ value: event.entity, label: event.entityLabel });
            }
        }
        return result;
    }

    private _computeAvailableEventNames(): IDeliveryFilterOption[] {
        if (!this._filters.app) {
            return [];
        }
        return this._availableEvents
            .filter(event => {
                if (event.app !== this._filters.app) {
                    return false;
                }
                if (this._filters.entity && event.entity !== this._filters.entity) {
                    return false;
                }
                return true;
            })
            .map(event => ({ value: event.eventName, label: event.label }));
    }
}

export const WebhookDeliveriesPagePresenter = Abstraction.createImplementation({
    implementation: WebhookDeliveriesPagePresenterImpl,
    dependencies: [
        ListPresenter,
        ListWebhookDeliveriesUseCase,
        ListAvailableEventsUseCase,
        ResendWebhookDeliveryUseCase,
        ListWebhooksUseCase
    ]
});
