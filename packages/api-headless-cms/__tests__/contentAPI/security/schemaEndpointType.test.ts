import { describe, expect, it } from "vitest";
import type { ExecutionResult } from "graphql";
import { useGraphQLHandler } from "~tests/testHelpers/useGraphQLHandler";
import { CmsSchemaExecutor } from "~/graphql/CmsSchemaExecutor.js";
import { CmsGraphQLSchemaFactory } from "~/graphql/CmsGraphQLSchemaFactory.js";
import { HeadlessCmsEndpointConfig } from "~/HeadlessCmsEndpointConfig.js";
import { setupGroupAndModels } from "~tests/testHelpers/setup.js";
import { useArticleManageHandler } from "~tests/testHelpers/useArticleManageHandler.js";
import { useCategoryManageHandler } from "~tests/testHelpers/useCategoryManageHandler.js";
import type { Container } from "@webiny/di";

const DELETE_GROUP_MUTATION = /* GraphQL */ `
    mutation {
        deleteContentModelGroup(id: "non-existing-group") {
            error {
                code
            }
        }
    }
`;

const LIST_ARTICLE_CATEGORIES_QUERY = /* GraphQL */ `
    {
        listArticlesApiModel {
            data {
                values {
                    category {
                        values {
                            title
                        }
                    }
                }
            }
        }
    }
`;

const LIST_MUTATIONS_QUERY = /* GraphQL */ `
    {
        __type(name: "Mutation") {
            fields {
                name
            }
        }
    }
`;

const INVALID_QUERY = "{ unknownField }";

describe("CMS schema executor endpoint type", () => {
    it("should not include manage parts in the read schema when requested from the manage endpoint", async () => {
        const handler = useGraphQLHandler({ path: "manage" });

        // Any request creates the context.
        await handler.listContentModelsQuery();
        const { container } = handler.getContext();
        expect(container.resolve(HeadlessCmsEndpointConfig).type).toEqual("manage");

        const result = (await container
            .resolve(CmsSchemaExecutor)
            .execute("read", { query: DELETE_GROUP_MUTATION })) as ExecutionResult;

        // The endpoint type of the request is restored after the schema is executed.
        expect(container.resolve(HeadlessCmsEndpointConfig).type).toEqual("manage");

        // The read schema must not contain manage-only mutations.
        expect(result.errors?.length).toBeGreaterThan(0);
        expect(result.data?.deleteContentModelGroup).toBeUndefined();
    });

    it("should still include manage parts in the manage schema", async () => {
        const handler = useGraphQLHandler({ path: "read" });

        await handler.listContentModelsQuery();
        const { container } = handler.getContext();
        expect(container.resolve(HeadlessCmsEndpointConfig).type).toEqual("read");

        const result = (await container
            .resolve(CmsSchemaExecutor)
            .execute("manage", { query: DELETE_GROUP_MUTATION })) as ExecutionResult;

        expect(container.resolve(HeadlessCmsEndpointConfig).type).toEqual("read");

        expect(result.errors).toBeUndefined();
        expect(result.data?.deleteContentModelGroup).toMatchObject({
            error: { code: expect.any(String) }
        });
    });

    it("should populate references with published revisions when another call finishes first", async () => {
        const handler = useGraphQLHandler({ path: "manage" });
        await setupGroupAndModels({ manager: handler, models: ["category", "article"] });

        const categories = useCategoryManageHandler({ path: "manage" });
        const [createdCategory] = await categories.createCategory({
            variables: {
                data: { values: { title: "Published", slug: "category" }, status: "published" }
            }
        });
        const category = createdCategory.data.createCategory.data!;
        await categories.createCategoryFrom({
            variables: { revision: category.id, data: { values: { title: "Draft" } } }
        });

        const articles = useArticleManageHandler({ path: "manage" });
        await articles.createArticle({
            data: {
                values: { title: "Article", category: { id: category.id, modelId: "category" } },
                status: "published"
            }
        });

        await handler.listContentModelsQuery();
        const executor = handler.getContext().container.resolve(CmsSchemaExecutor);
        await executor.execute("read", { query: "{ __typename }" });

        const [, result] = await Promise.all([
            executor.execute("read", { query: INVALID_QUERY }),
            executor.execute("read", { query: LIST_ARTICLE_CATEGORIES_QUERY })
        ]);

        expect(result).toEqual({
            data: {
                listArticlesApiModel: {
                    data: [{ values: { category: { values: { title: "Published" } } } }]
                }
            }
        });
    });

    it("should not include manage parts in the read schema when another call finishes during its build", async () => {
        const buildReached = Promise.withResolvers<void>();
        const continueBuild = Promise.withResolvers<void>();
        let pauseBuild = false;

        const handler = useGraphQLHandler({
            path: "manage",
            plugins: [
                (container: Container) => {
                    container.registerInstance(CmsGraphQLSchemaFactory, {
                        execute: async () => {
                            if (pauseBuild) {
                                buildReached.resolve();
                                await continueBuild.promise;
                            }
                            return [];
                        }
                    });
                }
            ]
        });
        await setupGroupAndModels({ manager: handler, models: ["category"] });
        await handler.listContentModelsQuery();
        const executor = handler.getContext().container.resolve(CmsSchemaExecutor);
        await executor.execute("preview", { query: "{ __typename }" });

        pauseBuild = true;
        const preview = executor.execute("preview", { query: INVALID_QUERY });
        const read = executor.execute("read", { query: LIST_MUTATIONS_QUERY });
        await Promise.all([preview, buildReached.promise]);
        continueBuild.resolve();

        const result = (await read) as ExecutionResult<any>;
        const mutations = result.data?.__type.fields.map((field: { name: string }) => field.name);
        expect(mutations).toEqual(["_empty"]);
    });
});
