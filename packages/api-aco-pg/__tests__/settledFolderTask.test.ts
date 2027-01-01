import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { CREATE_FLP_TASK_ID } from "@webiny/api-aco/flp/tasks/index.js";
import { DELETE_FLP_TASK_ID } from "@webiny/api-aco/flp/tasks/index.js";
import { SYNC_FLP_TASK_ID } from "@webiny/api-aco/flp/tasks/index.js";
import { UPDATE_FLP_TASK_ID } from "@webiny/api-aco/flp/tasks/index.js";
import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { AcoPgFeature } from "~/AcoPgFeature.js";

describe("the folder tasks a moved tenant brings along", () => {
    it("are known on Postgres, and end at once", async () => {
        const container = new Container();
        AcoPgFeature.register(container);

        const definitions = container.resolveAll(TaskDefinition);

        const ids = [CREATE_FLP_TASK_ID, DELETE_FLP_TASK_ID, SYNC_FLP_TASK_ID, UPDATE_FLP_TASK_ID];
        expect(definitions.map(({ id }) => id).sort()).toEqual(ids.sort());
        const response = { done: (message: string) => ({ status: "done", message }) };
        for (const { handler: Handler } of definitions) {
            const handler = new Handler();
            const result = await handler.run({ controller: { response } } as never);
            expect(result).toMatchObject({ status: "done" });
        }
    });
});
