import { z } from "zod";
import { KernelInstance } from "@webiny/api-kernel-core";
import { createImplementation } from "@webiny/feature/api";
import { getWcpApiUrl } from "@webiny/wcp";
import { AiModelCatalog as AiModelCatalogAbstraction } from "./abstractions.js";
import type { AiCatalogProvider } from "./abstractions.js";
import { Logger } from "~/features/logger/index.js";
import { HttpClient } from "~/features/httpClient/index.js";
import { ProcessCache } from "~/features/processCache/index.js";

const FETCH_TIMEOUT_MS = 3000;
const SUCCESS_TTL_MS = 60 * 60 * 1000;
const FAILURE_TTL_MS = 60 * 1000;

const optionalDate = z.coerce.date().optional();

const catalogSchema = z.object({
    providers: z.array(
        z.object({
            id: z.string(),
            name: z.string(),
            models: z.array(
                z.object({
                    id: z.string(),
                    name: z.string(),
                    deprecated: optionalDate,
                    endOfLife: optionalDate,
                    // Capabilities the catalog adds later are dropped here, not rejected.
                    supports: z
                        .object({
                            tools: z.boolean().optional(),
                            vision: z.boolean().optional(),
                            temperature: z.boolean().optional()
                        })
                        .optional()
                })
            )
        })
    )
});

/*
 * Process-wide on purpose: the catalog is the same for every tenant and request, and
 * `Ai.resolveLanguageModel()` reads it on every call, so a warm Lambda should fetch it once.
 */
const catalog = new ProcessCache<AiCatalogProvider[] | undefined>(1);

class RemoteAiModelCatalogImpl implements AiModelCatalogAbstraction.Interface {
    constructor(
        private readonly httpClient: HttpClient.Interface,
        private readonly logger: Logger.Interface,
        private readonly kernel?: KernelInstance.Interface
    ) {}

    listProviders(): Promise<AiCatalogProvider[] | undefined> {
        const url = getWcpApiUrl("/ai/models");

        return catalog.load({
            key: url,
            owner: this.kernel,
            load: async () => {
                const providers = await this.fetchProviders(url);
                const ttl = providers ? SUCCESS_TTL_MS : FAILURE_TTL_MS;
                return { value: providers, expiresAt: Date.now() + ttl, failed: !providers };
            }
        });
    }

    private async fetchProviders(url: string): Promise<AiCatalogProvider[] | undefined> {
        const response = await this.httpClient.requestJson({ url, timeoutMs: FETCH_TIMEOUT_MS });
        if (response.isFail()) {
            this.logger.warn({ url, error: response.error }, "Failed to load AI models.");
            return undefined;
        }

        const result = catalogSchema.safeParse(response.value);
        if (!result.success) {
            this.logger.warn({ url, error: result.error }, "Received invalid AI models.");
            return undefined;
        }

        return result.data.providers;
    }
}

export const RemoteAiModelCatalog = createImplementation({
    abstraction: AiModelCatalogAbstraction,
    implementation: RemoteAiModelCatalogImpl,
    dependencies: [HttpClient, Logger, [KernelInstance, { optional: true }]]
});
