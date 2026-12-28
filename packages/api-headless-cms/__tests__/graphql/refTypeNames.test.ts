import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { NullLogger } from "@webiny/api-core/features/logger/index.js";
import { RefFieldToGraphQL } from "~/features/graphql/fields/base/RefToGraphQL.js";
import { CmsModelFieldToGraphQL } from "~/features/graphql/fields/abstractions/CmsModelFieldToGraphQL.js";
import { GetLatestEntriesByIdsUseCase } from "~/features/contentEntry/GetLatestEntriesByIds/index.js";
import { GetPublishedEntriesByIdsUseCase } from "~/features/contentEntry/GetPublishedEntriesByIds/index.js";
import { GetModelUseCase } from "~/features/contentModel/GetModel/index.js";
import { HeadlessCmsEndpointConfig } from "~/HeadlessCmsEndpointConfig.js";

const field: any = {
    fieldId: "target",
    type: "ref",
    settings: { models: [{ modelId: "article" }, { modelId: "author" }] }
};

const buildResolver = (articleApiName: string) => {
    const container = new Container();
    container.register(RefFieldToGraphQL);
    container.registerInstance(Logger, new NullLogger());
    container.registerInstance(HeadlessCmsEndpointConfig, { type: "read" } as any);
    container.registerInstance(GetModelUseCase, {
        execute: async (modelId: string) => Result.ok({ modelId } as any)
    });
    const entries: any = { execute: async () => Result.ok([{ entryId: "1" }]) };
    container.registerInstance(GetPublishedEntriesByIdsUseCase, entries);
    container.registerInstance(GetLatestEntriesByIdsUseCase, entries);

    const models: any[] = [
        { modelId: "article", singularApiName: articleApiName },
        { modelId: "author", singularApiName: "Author" }
    ];
    const plugin = container.resolve(CmsModelFieldToGraphQL);
    const model: any = { modelId: "page", singularApiName: "Page" };
    const resolver: any = plugin.read.createResolver!({ model, field, models } as any);

    return () => {
        const parent = { values: { target: { modelId: "article", entryId: "1" } } };
        return resolver(parent, {}, { container });
    };
};

describe("ref field type names", () => {
    it("should keep each schema's own type names for the same model id", async () => {
        const first = buildResolver("Article");
        const second = buildResolver("NewsArticle");

        expect(await first()).toMatchObject({ __typename: "Article" });
        expect(await second()).toMatchObject({ __typename: "NewsArticle" });
    });
});
