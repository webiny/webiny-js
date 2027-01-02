import type { Logger } from "@webiny/api-core/features/logger/index.js";
import type { SqlSchemaSetupResult } from "@webiny/api-core-sql";
import { ApiObjectCount } from "@webiny/project-extensions-cloudflare/databases/ApiObjectCount.js";
import { CloudflareApi } from "~/api/CloudflareApi.js";
import type { CloudflareApiConfig } from "~/api/types.js";
import type { ApiObjects } from "~/object/types.js";
import { ObjectPicker } from "./ObjectPicker.js";
import type { PickedObjects } from "./ObjectPicker.js";

export class SetupSteps {
    constructor(
        private readonly config: CloudflareApiConfig,
        private readonly logger: Logger.Interface
    ) {}

    setUpDatabase(): Promise<SqlSchemaSetupResult[]> {
        return this.withApi(api => api.setUpDatabase());
    }

    async pickObjects(objects: ApiObjects, current: string[]): Promise<PickedObjects> {
        const { count } = ApiObjectCount.fromEnv(process.env);
        const ownDistanceMs = await this.withApi(api => api.storages.measureDistance());
        const picker = new ObjectPicker({ objects, count, ownDistanceMs });
        return picker.pick(current);
    }

    // A Worker can't use a connection that another request opened, so each step has its own API.
    private async withApi<T>(run: (api: CloudflareApi) => Promise<T>): Promise<T> {
        const api = CloudflareApi.create(this.config, {
            logger: this.logger,
            schemaManaged: false
        });
        try {
            return await run(api);
        } finally {
            await api.storages.close();
        }
    }
}
