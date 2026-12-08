// @vitest-environment jsdom
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ListPresenterFeature } from "@webiny/app-admin/presentation/listPresenter/feature.js";
import { AssistantPageContext } from "@webiny/app-admin/features/assistantPageContext/AssistantPageContext.js";
import { TaskExecutionsPresenterFeature } from "~/admin/presentation/TaskExecutions/feature.js";
import { TaskDetailPresenterFeature } from "~/admin/presentation/TaskDetail/feature.js";
import { ListTasksUseCase } from "~/admin/features/listTasks/abstractions.js";
import { DeleteTaskUseCase } from "~/admin/features/deleteTask/abstractions.js";
import { AbortTaskUseCase } from "~/admin/features/abortTask/abstractions.js";
import { ListDefinitionsUseCase } from "~/admin/features/listDefinitions/abstractions.js";
import { GetTaskUseCase } from "~/admin/features/getTask/abstractions.js";
import { ListLogsUseCase } from "~/admin/features/listLogs/abstractions.js";
import { TaskPermissions } from "~/admin/features/permissions/abstractions.js";
import { TaskNotFoundError } from "~/admin/domain/errors.js";
import type { Task } from "~/admin/shared/types.js";

const notAuthorized = new DomainError({
    code: "BackgroundTasks/Task/NotAuthorized",
    message: "Not authorized!"
});

const flush = () => new Promise(resolve => setTimeout(resolve, 0));

const task = { id: "task-1", name: "Task 1", definitionId: "myTask" } as Task;

const setupExecutions = () => {
    const container = new Container();
    container.register(AssistantPageContext).inSingletonScope();
    ListPresenterFeature.register(container);
    container.registerInstance(ListTasksUseCase, {
        execute: async () => Result.fail(notAuthorized)
    });
    container.registerInstance(DeleteTaskUseCase, {
        execute: async () => Result.fail(notAuthorized)
    });
    container.registerInstance(AbortTaskUseCase, {
        execute: async () => Result.fail(notAuthorized)
    });
    container.registerInstance(ListDefinitionsUseCase, {
        execute: async () => Result.fail(notAuthorized)
    });
    container.registerInstance(TaskPermissions, {
        canRead: () => true,
        canDelete: () => true
    } as unknown as TaskPermissions.Interface);
    TaskExecutionsPresenterFeature.register(container);
    return TaskExecutionsPresenterFeature.resolve(container).presenter;
};

describe("TaskExecutionsPresenter", () => {
    it("shows the API's error message when listing tasks fails", async () => {
        const presenter = setupExecutions();

        presenter.init();
        await flush();

        expect(presenter.vm.list.error?.message).toBe("Not authorized!");
        expect(presenter.vm.list.rows).toEqual([]);
        expect(presenter.vm.definitionOptions).toEqual([]);
    });

    it("rejects deleteTask and abortTask with the use case's error", async () => {
        const presenter = setupExecutions();
        presenter.selectTask(task);

        await expect(presenter.deleteTask("task-1")).rejects.toBe(notAuthorized);
        await expect(presenter.abortTask("task-1")).rejects.toBe(notAuthorized);
        // A failed delete keeps the selected task.
        expect(presenter.selectedTask).toEqual(task);
    });
});

describe("TaskDetailPresenter", () => {
    it("loads the logs of a task the API doesn't return", async () => {
        const container = new Container();
        container.registerInstance(GetTaskUseCase, {
            execute: async () => Result.fail(new TaskNotFoundError())
        });
        container.registerInstance(ListLogsUseCase, {
            execute: async () =>
                Result.ok({
                    items: [],
                    meta: { cursor: null, hasMoreItems: false, totalCount: 0 }
                })
        });
        TaskDetailPresenterFeature.register(container);
        const { presenter } = TaskDetailPresenterFeature.resolve(container);

        await presenter.init("task-1");

        expect(presenter.vm.task).toBeNull();
        expect(presenter.vm.loading).toBe(false);
        expect(presenter.vm.logs.pagination.loading).toBe(false);
    });
});
