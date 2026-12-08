import { makeAutoObservable } from "mobx";
import { observable } from "mobx";
import { runInAction } from "mobx";
import { ListScheduledActionsUseCase } from "@webiny/app-scheduler/features/listScheduledActions/abstractions.js";
import { GetScheduledActionUseCase } from "@webiny/app-scheduler/features/getScheduledAction/abstractions.js";
import type { SchedulerEntry } from "@webiny/app-scheduler/types.js";
import { createNamespace } from "~/utils/index.js";
import { ScheduledActionsPresenter as Abstraction } from "./abstractions.js";
import { type IScheduledActionsPresenter } from "./abstractions.js";

const PAGE_SIZE = 100;

/**
 * Holds the scheduled actions relevant to the current view (entries list or a single entry),
 * keyed by target (entry) id. Fetching is driven by the presenters that own the view — the list
 * presenter decorator reloads on row changes, the form alert loads the open entry — so this holds
 * no invalidation logic of its own beyond `reload()`.
 */
class ScheduledActionsPresenterImpl implements IScheduledActionsPresenter {
    private _scheduledActions = observable.map<string, SchedulerEntry>();
    private _lastLoad: (() => Promise<void>) | null = null;

    constructor(
        private listScheduledActions: ListScheduledActionsUseCase.Interface,
        private getScheduledActionUseCase: GetScheduledActionUseCase.Interface
    ) {
        makeAutoObservable<
            ScheduledActionsPresenterImpl,
            "listScheduledActions" | "getScheduledActionUseCase" | "_lastLoad"
        >(this, {
            listScheduledActions: false,
            getScheduledActionUseCase: false,
            _lastLoad: false
        });
    }

    getScheduledAction(targetId: string): SchedulerEntry | undefined {
        return this._scheduledActions.get(targetId);
    }

    loadForModel(modelId: string): Promise<void> {
        const namespace = createNamespace({ modelId });
        this._lastLoad = () => this.fetchModel(namespace);
        return this._lastLoad();
    }

    loadForEntry(modelId: string, entryId: string): Promise<void> {
        const namespace = createNamespace({ modelId });
        this._lastLoad = () => this.fetchEntry(namespace, entryId);
        return this._lastLoad();
    }

    reload(): Promise<void> {
        return this._lastLoad ? this._lastLoad() : Promise.resolve();
    }

    dispose(): void {
        runInAction(() => this._scheduledActions.clear());
        this._lastLoad = null;
    }

    private async fetchModel(namespace: string): Promise<void> {
        const actions = new Map<string, SchedulerEntry>();
        let after: string | undefined = undefined;

        do {
            const result = await this.listScheduledActions.execute({
                namespace,
                limit: PAGE_SIZE,
                after,
                sort: ["scheduledFor_ASC"]
            });
            if (result.isFail()) {
                console.error(result.error);
                return;
            }
            const { items, meta } = result.value;
            for (const item of items) {
                actions.set(item.targetId, item);
            }
            after = meta.hasMoreItems ? (meta.cursor ?? undefined) : undefined;
        } while (after);

        runInAction(() => {
            this._scheduledActions.replace(actions);
        });
    }

    private async fetchEntry(namespace: string, entryId: string): Promise<void> {
        const result = await this.getScheduledActionUseCase.execute({ namespace, id: entryId });

        if (result.isFail()) {
            if (result.error.is("Scheduler/ScheduledAction/NotFound")) {
                runInAction(() => {
                    this._scheduledActions.delete(entryId);
                });
                return;
            }
            console.error(result.error);
            return;
        }

        runInAction(() => {
            this._scheduledActions.set(entryId, result.value);
        });
    }
}

export const ScheduledActionsPresenter = Abstraction.createImplementation({
    implementation: ScheduledActionsPresenterImpl,
    dependencies: [ListScheduledActionsUseCase, GetScheduledActionUseCase]
});
