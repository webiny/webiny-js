import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { TenantScopes } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { useHandler } from "~tests/context/useHandler";
import { createMockModels } from "./mocks/models";
import type { Context as TasksContext } from "@webiny/background-tasks/api/types";
import type { CmsContext } from "~/types";
import { createRunner } from "@webiny/background-tasks/testing/index.js";
import type { CreateIndexesRunner } from "@webiny/api-search-index-tasks";
import { TenantIndexFactory } from "@webiny/api-search-index-tasks";
import { createTestModelIndexName } from "@webiny/api-headless-cms-utils-os/testing/index.js";
import { CreateTaskUseCase } from "@webiny/background-tasks/api";
import { GetRunnableTaskDefinitionUseCase } from "@webiny/background-tasks/api";
import { GetTaskUseCase } from "@webiny/background-tasks/api";

interface Context extends TasksContext, CmsContext {}

describe("Create index task", () => {
    it("should create an index configuration for each of the models defined", async () => {
        const { handler } = useHandler<Context>({
            plugins: createMockModels()
        });

        const context = await handler({
            path: "/cms/manage/en-US",
            headers: {
                "x-webiny-cms-endpoint": "manage",
                "x-tenant": "root"
            }
        });

        const indexFactories = context.container.resolveAll(TenantIndexFactory);

        expect(indexFactories).toHaveLength(1);

        const plugin = indexFactories[0];

        const indexes = (
            await plugin.getIndexList({
                id: "root"
            })
        ).sort((a, b) => (a.index > b.index ? 1 : -1));

        expect(indexes).toHaveLength(8);

        const indexName = (model: { tenant: string; modelId: string }) =>
            createTestModelIndexName(context.container, { model: model as any });

        const expectedIndexes = await Promise.all(
            [
                "wbyTask",
                "wbyTaskLog",
                "car",
                "author",
                "book",
                "category",
                "tag",
                "backgroundtasksettings"
            ].map(async modelId => ({
                index: await indexName({ tenant: "root", modelId }),
                settings: expect.any(Object)
            }))
        );

        expect(indexes).toEqual(expectedIndexes.sort((a, b) => (a.index > b.index ? 1 : -1)));
    });

    it("should create an index for each of the models defined", async () => {
        const { handler, elasticsearch } = useHandler<Context>({
            plugins: createMockModels()
        });

        const context = await handler({
            path: "/cms/manage/en-US",
            headers: {
                "x-webiny-cms-endpoint": "manage",
                "x-tenant": "root"
            }
        });

        const task = (
            await context.container.resolve(CreateTaskUseCase).execute<CreateIndexesRunner.Input>({
                name: "Create indexes",
                definitionId: "elasticsearchCreateIndexes",
                input: {
                    matching: "-car"
                }
            })
        ).value;

        // `getDefinition` composes the definition's metadata with its handler's behaviour, which
        // is what the runner receives. Resolving the raw TaskDefinition gives metadata only: the
        // hooks live on the handler it names.
        const createIndexesTask = context.container
            .resolve(GetRunnableTaskDefinitionUseCase)
            .execute("elasticsearchCreateIndexes").value!;

        const runner = createRunner({
            context,
            task: createIndexesTask
        });

        // System tasks may only be triggered by full access in the root tenant; this test runs as
        // trusted code, so trigger outside of authorization.
        await context.container.resolve(IdentityContext).withoutAuthorization(() => {
            return createIndexesTask.onBeforeTrigger!({
                data: {
                    input: {
                        matching: "-car"
                    },
                    name: createIndexesTask.title,
                    definitionId: createIndexesTask.id
                },
                definition: createIndexesTask
            });
        });

        // A task runs in its tenant's scope, as the background task handler runs it: the task
        // creates the indexes of every tenant, each in its own scope, as the user who runs it.
        const result = await context.container
            .resolve(TenantScopes)
            .withRootTenant(() => runner({ webinyTaskId: task.id }));

        const indexName = (model: { tenant: string; modelId: string }) =>
            createTestModelIndexName(context.container, { model: model as any });

        const done: string[] = await Promise.all([
            indexName({ tenant: "root", modelId: "car" }),
            indexName({ tenant: "webiny", modelId: "car" }),
            indexName({ tenant: "dev", modelId: "car" }),
            indexName({ tenant: "sales", modelId: "car" })
        ]);

        expect(result).toEqual({
            status: "done",
            webinyTaskId: task.id,
            webinyTaskDefinitionId: createIndexesTask.id,
            tenant: "root",
            message: "Indexes created.",
            output: {
                done: expect.arrayContaining(done)
            }
        });
        expect(result.status).toBe("done");

        const doneTask = (await context.container.resolve(GetTaskUseCase).execute(task.id)).value;
        expect(doneTask?.output).toEqual({
            done
        });
        for (const index of done) {
            let result: Record<string, any> = {};
            try {
                result = await elasticsearch.indices?.exists({
                    index
                });
            } catch (ex) {
                result.body = ex.message;
            }
            expect(result?.body).toBeTrue();
        }
    });
});
