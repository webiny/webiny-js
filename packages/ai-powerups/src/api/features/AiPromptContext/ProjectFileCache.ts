import { compress } from "@webiny/utils/features/compression/legacy/gzip.js";
import { decompress } from "@webiny/utils/features/compression/legacy/gzip.js";
import { KeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { ProjectFileCache as Abstraction } from "./abstractions.js";
import { ProjectFileContent } from "./abstractions.js";

const CACHE_TTL_DAYS = 30;

interface CachedProjectContext {
    files: ProjectFileContent[];
}

class ProjectFileCacheImpl implements Abstraction.Interface {
    /**
     * `projectId` comes from the client, so the cache lives in the tenant's own store, to never
     * serve file contents of another tenant.
     */
    constructor(
        private keyValueStore: KeyValueStore.Interface,
        private logger: Logger.Interface
    ) {}

    async get(
        projectId: string,
        version: number
    ): Promise<{ files: ProjectFileContent[]; hit: boolean }> {
        const key = this.cacheKey(projectId, version);
        const cached = await this.keyValueStore.get<string>(key);

        if (!cached.isFail() && cached.value) {
            try {
                const decompressed = await decompress(Buffer.from(cached.value, "base64"));
                const parsed = JSON.parse(decompressed.toString("utf-8")) as CachedProjectContext;
                return { files: parsed.files, hit: true };
            } catch (error) {
                this.logger.warn(
                    { key, error },
                    "ProjectFileCache: cache entry corrupted, rebuilding"
                );
            }
        }

        return { files: [], hit: false };
    }

    async set(projectId: string, version: number, files: ProjectFileContent[]): Promise<void> {
        const key = this.cacheKey(projectId, version);

        try {
            const payload: CachedProjectContext = { files };
            const compressed = await compress(JSON.stringify(payload));
            const expiresAt = new Date();
            expiresAt.setDate(expiresAt.getDate() + CACHE_TTL_DAYS);
            const encoded = compressed.toString("base64");
            await this.keyValueStore.set(key, encoded, { expiresAt });
        } catch (error) {
            this.logger.warn({ key, error }, "ProjectFileCache: cache write failed");
        }
    }

    private cacheKey(projectId: string, version: number): string {
        return `AiProjectContext/${projectId}/v${version}`;
    }
}

export const ProjectFileCache = Abstraction.createImplementation({
    implementation: ProjectFileCacheImpl,
    dependencies: [KeyValueStore, Logger]
});
