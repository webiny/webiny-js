import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Container } from "@webiny/di";
import { BuildParam } from "@webiny/api-core/features/buildParams/index.js";
import { CreateTenantUseCase } from "@webiny/api-core/exports/api/tenancy.js";
import { useGraphQLHandler } from "~tests/testHelpers/useGraphQLHandler";
import { CmsGraphQLSchemaFactory } from "~/graphql/CmsGraphQLSchemaFactory.js";
import { createCmsGroupPlugin } from "~/plugins/index.js";
import { createModelPlugin } from "~/plugins/index.js";
import { createModelField } from "~/utils/createModelField.js";

const group = { id: "content", name: "Content", slug: "content", description: "", icon: null };

const articleModel = createModelPlugin({
    name: "Article",
    modelId: "article",
    singularApiName: "Article",
    pluralApiName: "Articles",
    titleFieldId: "title",
    group: group.slug,
    description: "",
    icon: null,
    layout: [["title"]],
    fields: [createModelField({ id: "title", fieldId: "title", type: "text", label: "Title" })]
});

const CREATE_ARTICLE = /* GraphQL */ `
    mutation CreateArticle($title: String!) {
        createArticle(data: { values: { title: $title } }) {
            error {
                message
            }
        }
    }
`;

const LIST_ARTICLES = /* GraphQL */ `
    {
        listArticles {
            data {
                values {
                    title
                }
            }
        }
    }
`;

const setup = async (maxModels: number) => {
    let builds = 0;
    const registerServices = (container: Container) => {
        container.registerInstance(BuildParam, {
            key: "CmsSchemaCacheMaxModels",
            value: maxModels
        });
        // A schema build runs every schema factory once.
        container.registerInstance(CmsGraphQLSchemaFactory, {
            execute: async () => {
                builds++;
                return [];
            }
        });
    };
    const handler = useGraphQLHandler({
        path: "manage",
        plugins: [createCmsGroupPlugin(group), articleModel, registerServices]
    });

    await handler.invoke({ body: { query: "{ __typename }" } });
    const createTenant = handler.getContext().container.resolve(CreateTenantUseCase);
    await createTenant.execute({ id: "other", name: "Other", description: "", tags: [] });

    const createArticle = async (tenant: string, title: string) => {
        const [response] = await handler.invoke({
            body: { query: CREATE_ARTICLE, variables: { title } },
            headers: { "x-tenant": tenant }
        });
        expect(response).toEqual({ data: { createArticle: { error: null } } });
    };

    const listTitles = async (tenant: string): Promise<string[]> => {
        const [response] = await handler.invoke({
            body: { query: LIST_ARTICLES },
            headers: { "x-tenant": tenant }
        });
        const articles: any[] = response.data.listArticles.data;
        return articles.map(article => article.values.title);
    };

    await createArticle("root", "Root article");
    await createArticle("other", "Other article");

    const countBuilds = async (cb: () => Promise<void>) => {
        const before = builds;
        await cb();
        return builds - before;
    };

    return { listTitles, countBuilds };
};

describe("CMS schema cache limit", () => {
    it("should rebuild a dropped schema for the right tenant, also when it is over the limit alone", async () => {
        const { listTitles, countBuilds } = await setup(0);

        const builds = await countBuilds(async () => {
            expect(await listTitles("root")).toEqual(["Root article"]);
            expect(await listTitles("other")).toEqual(["Other article"]);
            expect(await listTitles("root")).toEqual(["Root article"]);
            expect(await listTitles("other")).toEqual(["Other article"]);
        });
        expect(builds).toBe(4);

        const repeated = await countBuilds(async () => {
            expect(await listTitles("other")).toEqual(["Other article"]);
        });
        expect(repeated).toBe(0);
    });

    it("should keep the schemas of both tenants when they fit in the limit", async () => {
        const { listTitles, countBuilds } = await setup(100);

        const builds = await countBuilds(async () => {
            expect(await listTitles("root")).toEqual(["Root article"]);
            expect(await listTitles("other")).toEqual(["Other article"]);
            expect(await listTitles("root")).toEqual(["Root article"]);
        });
        expect(builds).toBe(0);
    });
});
