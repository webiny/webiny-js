import type { CloudflareApiConfig } from "~/api/types.js";
import { createWorkerLogger } from "~/logger/createWorkerLogger.js";
import type { ApiObjects } from "~/object/types.js";
import { SetupSteps } from "./SetupSteps.js";
import { SetupToken } from "./SetupToken.js";

export interface SetupEnv {
    API_OBJECTS: ApiObjects;
}

export interface SetupWorker {
    fetch(request: Request, env: SetupEnv): Promise<Response>;
}

// What failed, and the error behind it when there is one.
function getReason(error: unknown): string {
    if (!(error instanceof Error)) {
        return String(error);
    }
    return error.cause instanceof Error ? `${error.message} ${error.cause.message}` : error.message;
}

/*
 * The Worker only the deploy calls. `POST /database` sets up the schema, and has to succeed before
 * a new version of the API takes traffic. `POST /objects` picks the objects the router sends
 * requests to, and needs the API to be deployed: `{ "current": [names] }` in, the picked ones out.
 */
export function createSetupWorker(config: CloudflareApiConfig): SetupWorker {
    const logger = createWorkerLogger();
    const steps = new SetupSteps(config, logger);

    const run = async (request: Request, env: SetupEnv): Promise<Response> => {
        const { pathname } = new URL(request.url);
        if (request.method === "POST" && pathname === "/database") {
            const storages = await steps.setUpDatabase();
            return Response.json({ storages });
        }
        if (request.method === "POST" && pathname === "/objects") {
            const { current = [] } = await request.json();
            const { picked, measured } = await steps.pickObjects(env.API_OBJECTS, current);
            return Response.json({ objects: picked.map(({ name }) => name), measured });
        }
        return new Response("Not found", { status: 404 });
    };

    return {
        async fetch(request, env) {
            const token = SetupToken.fromEnv(process.env);
            if (!token.allows(request)) {
                return new Response("Not found", { status: 404 });
            }
            try {
                return await run(request, env);
            } catch (error) {
                logger.error({ error }, "The setup failed.");
                // The caller is the deploy, which shows the reason.
                return Response.json({ message: getReason(error) }, { status: 500 });
            }
        }
    };
}
