import { makeAutoObservable } from "mobx";
import { ListPresenter } from "@webiny/app-admin/presentation/listPresenter/abstractions.js";
import { ListScheduledActionsUseCase } from "~/features/listScheduledActions/abstractions.js";
import { CancelScheduledActionUseCase } from "~/features/cancelScheduledAction/abstractions.js";
import { SchedulerListPresenter as Abstraction } from "./abstractions.js";
import { type ISchedulerListPresenter } from "./abstractions.js";
import { SchedulerListDataSource } from "./SchedulerListDataSource.js";
import type { SchedulerEntry } from "~/types.js";

class SchedulerListPresenterImpl implements ISchedulerListPresenter {
    private _namespace!: string;

    constructor(
        private readonly _listPresenter: ListPresenter.Interface<SchedulerEntry>,
        private readonly listScheduledActions: ListScheduledActionsUseCase.Interface,
        private readonly cancelScheduledAction: CancelScheduledActionUseCase.Interface
    ) {
        makeAutoObservable(this);
    }

    get list(): ListPresenter.Interface<SchedulerEntry> {
        return this._listPresenter;
    }

    init(params: { namespace: string }) {
        this._namespace = params.namespace;
        const dataSource = new SchedulerListDataSource(this.listScheduledActions, params.namespace);
        this._listPresenter.init({
            dataSource,
            initialSort: { field: "scheduledFor", direction: "DESC" },
            limit: 50,
            itemLabel: { singular: "scheduled action", plural: "scheduled actions" },
            assistant: {
                view: () => "Scheduled publish and unpublish actions",
                rowTitle: entry => `${entry.title} (${entry.actionType})`,
                details: () => ({ namespace: this._namespace })
            }
        });
    }

    dispose(): void {
        this._listPresenter.dispose();
    }

    async cancelItem(id: string) {
        const result = await this.cancelScheduledAction.execute({
            namespace: this._namespace,
            id
        });
        // `useCancelSchedulerItem` shows the error when this rejects.
        if (result.isFail()) {
            throw result.error;
        }
        await this._listPresenter.actions.refresh();
    }
}

export const SchedulerListPresenter = Abstraction.createImplementation({
    implementation: SchedulerListPresenterImpl,
    dependencies: [ListPresenter, ListScheduledActionsUseCase, CancelScheduledActionUseCase]
});
