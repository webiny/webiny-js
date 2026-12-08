import { makeAutoObservable } from "mobx";
import { runInAction } from "mobx";
import { computed } from "mobx";
import type { Task } from "~/admin/shared/types.js";
import type { TaskLog } from "~/admin/shared/types.js";
import { TaskDetailPresenter as Abstraction } from "./abstractions.js";
import { type ITaskDetailPresenter } from "./abstractions.js";
import { type ITaskDetailViewModel } from "./abstractions.js";
import { GetTaskUseCase } from "~/admin/features/getTask/abstractions.js";
import { ListLogsUseCase } from "~/admin/features/listLogs/abstractions.js";

class TaskDetailPresenterImpl implements ITaskDetailPresenter {
    private _task: Task | null = null;
    private _loading = false;
    private _logs: TaskLog[] = [];
    private _logsLoading = false;
    private _logsCursor: string | null = null;
    private _logsHasMore = false;
    private _logsTotalCount = 0;
    private _taskId: string | null = null;

    constructor(
        private readonly getTaskUseCase: GetTaskUseCase.Interface,
        private readonly listLogsUseCase: ListLogsUseCase.Interface
    ) {
        makeAutoObservable(this, { vm: computed });
    }

    get vm(): ITaskDetailViewModel {
        return {
            task: this._task,
            loading: this._loading,
            logs: {
                rows: this._logs,
                pagination: {
                    totalCount: this._logsTotalCount,
                    loading: this._logsLoading,
                    hasMore: this._logsHasMore
                }
            }
        };
    }

    async init(taskId: string): Promise<void> {
        this._taskId = taskId;
        this._loading = true;
        this._logs = [];
        this._logsCursor = null;
        this._logsHasMore = false;
        this._logsTotalCount = 0;

        const result = await this.getTaskUseCase.execute(taskId);

        runInAction(() => {
            this._task = result.isOk() ? result.value : null;
            this._loading = false;
        });

        if (result.isFail() && !result.error.is("BackgroundTasks/Task/NotFoundError")) {
            throw result.error;
        }

        // A task the API doesn't return still has its logs: the drawer shows the list's row.
        await this.fetchLogs();
    }

    async loadMore(): Promise<void> {
        if (!this._logsHasMore || this._logsLoading) {
            return;
        }

        await this.fetchLogs(this._logsCursor);
    }

    private async fetchLogs(after?: string | null): Promise<void> {
        this._logsLoading = true;

        const result = await this.listLogsUseCase.execute({
            where: { task: this._taskId! },
            sort: ["createdOn_DESC"],
            limit: 50,
            after: after || undefined
        });

        if (result.isFail()) {
            runInAction(() => {
                this._logsLoading = false;
            });
            throw result.error;
        }

        const { items, meta } = result.value;

        runInAction(() => {
            if (after) {
                this._logs = [...this._logs, ...items];
            } else {
                this._logs = items;
            }
            this._logsCursor = meta.cursor;
            this._logsHasMore = meta.hasMoreItems;
            this._logsTotalCount = meta.totalCount;
            this._logsLoading = false;
        });
    }
}

export const TaskDetailPresenter = Abstraction.createImplementation({
    implementation: TaskDetailPresenterImpl,
    dependencies: [GetTaskUseCase, ListLogsUseCase]
});
