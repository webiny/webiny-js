import { DurableObject } from "cloudflare:workers";
import type { DurableObjectState } from "@cloudflare/workers-types";
import type { CloudflareApiConfig } from "~/api/types.js";
import { createWorkerLogger } from "~/logger/createWorkerLogger.js";
import { ApiRunner } from "./ApiRunner.js";
import { KeepLoaded } from "./KeepLoaded.js";
import type { ApiObjectStub } from "./types.js";

export interface ApiObject extends ApiObjectStub {
    alarm(): Promise<void>;
}

export type ApiObjectClass = new (state: DurableObjectState, env: unknown) => ApiObject;

/*
 * The Durable Object class that runs the API. The constructor must stay cheap: after Cloudflare
 * unloads an object, its alarm runs it too.
 */
export function createApiObject(config: CloudflareApiConfig): ApiObjectClass {
    return class extends DurableObject implements ApiObject {
        private readonly logger = createWorkerLogger();
        private readonly runner = new ApiRunner(config, this.logger);
        private readonly loaded: KeepLoaded;

        constructor(state: DurableObjectState, env: unknown) {
            super(state, env);
            this.loaded = new KeepLoaded(state.storage);
        }

        async fetch(request: Request): Promise<Response> {
            const loaded = this.keepLoaded();
            this.ctx.waitUntil(loaded);
            return this.runner.handle(request);
        }

        async alarm(): Promise<void> {
            await this.loaded.onAlarm();
        }

        async measureDatabaseDistance(): Promise<number> {
            return this.runner.measureDatabaseDistance();
        }

        async keepLoaded(): Promise<void> {
            try {
                await this.loaded.onRequest();
            } catch (error) {
                this.logger.error({ error }, "The object couldn't set its alarm.");
            }
        }
    };
}
