import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ResolverAttachment } from "@webiny/api-graphql";
import type { ApiEndpoint } from "~/types/index.js";
import { HeadlessCmsEndpointConfig } from "~/HeadlessCmsEndpointConfig.js";
import { generateSchema } from "~/graphql/generateSchema.js";
import { InPlaceResolvers } from "~/graphql/InPlaceResolvers.js";
import { ListModelsUseCase } from "~/features/contentModel/ListModels/index.js";
import { useHandler } from "~tests/testHelpers/useHandler.js";
import { useGraphQLHandler } from "~tests/testHelpers/useGraphQLHandler.js";
import { setupGroupAndModels } from "~tests/testHelpers/setup.js";
import { findParsedSdl } from "./findParsedSdl.js";

const endpoints: ApiEndpoint[] = ["manage", "read", "preview"];

describe("parsed SDL of the CMS schemas", () => {
    const manager = useGraphQLHandler({ path: "manage" });

    it.each(endpoints)("is dropped once the %s schema is built", async type => {
        await setupGroupAndModels({ manager, models: ["fruit"] });

        const { handler } = useHandler();
        const context = await handler({
            path: `/cms/${type}`,
            headers: {
                "x-tenant": "root",
                "x-webiny-cms-endpoint": type
            }
        });
        const models = await context.container.resolve(ListModelsUseCase).execute();

        const endpointConfig = context.container.resolve(HeadlessCmsEndpointConfig);
        const schema = await endpointConfig.run(type, () => {
            return generateSchema({ context, models: models.value, type });
        });

        expect(schema.getType("FruitApiModel")).toBeDefined();
        const mutations = Object.keys(schema.getMutationType()?.getFields() ?? {});
        expect(mutations.includes("createContentModel")).toBe(type === "manage");
        expect(findParsedSdl(schema)).toEqual([]);
        // A default like this in Webiny's own typeDefs would make every CMS schema slower to build.
        expect(InPlaceResolvers.for(ResolverAttachment.to(schema), {}).isSafe()).toBe(true);
    });
});
