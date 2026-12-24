import { z } from "zod";
import { defineExtension } from "~/defineExtension/index.js";

/**
 * Internal: says that a component declares a main storage. Every component that does renders it, so
 * `MainStorages` finds two of them whichever they are. The components' own entries can't
 * tell: several of them render one shared, single entry (`ExternalPostgres` on AWS, `Infra/Postgres`
 * in a standalone project), of which only the last one is kept.
 */
export const MainStorage = defineExtension({
    type: "Project/MainStorage",
    tags: { runtimeContext: "project", hosting: "all" },
    description: "A main storage the project config declares (internal).",
    multiple: true,
    paramsSchema: z.object({
        component: z
            .string()
            .min(1)
            .describe("How a project config declares it, e.g. `<Infra.Core.DynamoDb />`.")
    })
});
