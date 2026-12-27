import type { CopyBackend } from "../../../api-composition-aws-ddb/__tests__/tenantCopy/contract/CopyBackend.js";
import { createCopyProbe } from "../../../api-composition-aws-ddb/__tests__/tenantCopy/contract/copyProbe.js";
import type { CopyProbeAction } from "../../../api-composition-aws-ddb/__tests__/tenantCopy/contract/copyProbe.js";
import { createMultiStorageServer } from "../createMultiStorageServer.js";
import { installAndLogIn } from "../installAndLogIn.js";

const PG_2 = "pg-2";

/* The main storage, and a Postgres tenant storage. Self-hosted logins are on both. */
export const startCopyBackend = async (
    defaultStorage: "pglite" | "sqlite",
    moreActions: Record<string, CopyProbeAction> = {}
): Promise<CopyBackend> => {
    const server = await createMultiStorageServer({
        defaultStorage,
        extraStorages: [PG_2],
        extensions: [createCopyProbe(moreActions)]
    });
    const token = await installAndLogIn(server);

    return {
        graphql: async (query, variables) => {
            const { body } = await server.graphql(query, variables, { token });
            if (body.errors) {
                throw new Error(JSON.stringify(body.errors));
            }
            return body.data;
        },
        source: "default",
        target: PG_2,
        areKeyValuesCountedByCopy: false,
        knex: server.connections[PG_2],
        close: server.close
    };
};
