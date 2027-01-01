import { z } from "zod";
// Not the folder's index, which imports the components that use this schema.
import { CloudRegion } from "~/databases/CloudRegion.js";

const MAX_POOL_SIZE = 64;

const connectionSchema = z.object({
    port: z.number().int().describe("Port."),
    user: z.string().min(1).describe("User."),
    password: z.string().min(1).describe("Password.")
});

/*
 * A Postgres database that a project on Cloudflare connects to, as its provider's component declares
 * it: the default storage's and an extra storage's alike. Every connection uses TLS, verified.
 */
export const cloudflareDatabaseSchema = {
    component: z
        .string()
        .min(1)
        .describe(
            "How a project config declares the database, e.g. `<Infra.Core.Acme />`, for the messages about it."
        ),
    family: z
        .string()
        .min(1)
        .describe("The provider's name for the database, e.g. `Acme Postgres`."),
    host: z.string().min(1).describe("Host."),
    database: z.string().min(1).describe("Database name."),
    schema: z.string().min(1).describe("The schema the storage's tables live in."),
    api: connectionSchema.describe("How the API connects."),
    setup: connectionSchema.describe(
        "How the schema setup connects. Only the setup Worker gets these settings."
    ),
    poolSize: z
        .number()
        .int()
        .min(1)
        .max(MAX_POOL_SIZE)
        .describe(
            "The most connections one API object keeps open to each storage when this is the default storage."
        ),
    pooler: z
        .object({
            id: z
                .string()
                .min(1)
                .describe("Databases with the same id share one pooler, and so its limit."),
            name: z.string().min(1).describe("How messages name the pooler."),
            maxClients: z.number().int().min(1).describe("The most connections it accepts.")
        })
        .describe("The connection pooler the API connects to."),
    region: CloudRegion.schema
        .optional()
        .describe(
            "The cloud region the database runs in, as Cloudflare names it, e.g. `aws:eu-central-1`. The API runs next to the default storage's."
        )
};
