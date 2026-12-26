import { describe, it, expect } from "vitest";
import { useRawHandler } from "~tests/helpers/useRawHandler";
import { createTaskDefinition } from "~tests/helpers/createTaskDefinition.js";
import { TriggerScheduledTasksUseCase } from "~/api/features/TriggerScheduledTasks/index.js";
import { ListTasksUseCase } from "~/api/features/ListTasks/index.js";

const done = ({ controller }: any) => controller.response.done();

describe("tasks - scheduled tasks", () => {
    const handler = useRawHandler({
        plugins: [
            createTaskDefinition({
                id: "dailyOne",
                title: "Daily #1",
                schedule: "daily",
                run: done
            }),
            createTaskDefinition({
                id: "dailyTwo",
                title: "Daily #2",
                schedule: "daily",
                run: done
            }),
            createTaskDefinition({ id: "notScheduled", title: "Not scheduled", run: done })
        ]
    });

    it("starts the task of every definition with the schedule, and no other", async () => {
        const context = await handler.handle();

        const result = await context.container
            .resolve(TriggerScheduledTasksUseCase)
            .execute("daily");

        expect(result).toEqual({ triggered: ["dailyOne", "dailyTwo"], failed: [] });

        const listed = await context.container.resolve(ListTasksUseCase).execute();
        const definitionIds = listed.value.items.map(task => task.definitionId).sort();
        expect(definitionIds).toEqual(["dailyOne", "dailyTwo"]);
    });
});
