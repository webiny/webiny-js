import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { KernelInstance } from "@webiny/api-kernel-core";
import { Result } from "@webiny/feature/api";
import { ClientMetadataDocumentUrl } from "~/api/domain/ClientMetadataDocumentUrl.js";
import { MetadataDocumentLifetime } from "~/api/domain/MetadataDocumentLifetime.js";
import { ClientMetadataDocumentCache } from "~/api/features/clients/abstractions.js";
import { ClientMetadataDocuments } from "~/api/features/clients/abstractions.js";
import { MetadataDocumentFetcher } from "~/api/features/clients/abstractions.js";
import { FetchedClientMetadataDocuments } from "~/api/features/clients/FetchedClientMetadataDocuments.js";
import { MemoryClientMetadataDocumentCache } from "~/api/features/clients/MemoryClientMetadataDocumentCache.js";

const CLIENT_ID = "https://claude.ai/oauth/claude-code-client-metadata";

const DOCUMENT = {
    client_id: CLIENT_ID,
    client_name: "Claude Code",
    redirect_uris: ["http://localhost/callback"]
};

const answer = async () => {
    return Result.ok({
        document: DOCUMENT,
        lifetime: MetadataDocumentLifetime.fromCacheControl("max-age=300")
    });
};

const setup = () => {
    // One for the process, as in `OAuthFeature`.
    const cache = new MemoryClientMetadataDocumentCache();
    const fetch = vi.fn<MetadataDocumentFetcher.Interface["fetch"]>(answer);

    const createKernel = () => {
        const container = new Container();
        container.registerInstance(KernelInstance, { id: Symbol("Kernel") });
        container.registerInstance(MetadataDocumentFetcher, { fetch });
        container.registerInstance(ClientMetadataDocumentCache, cache);
        container.register(FetchedClientMetadataDocuments);
        return container.resolve(ClientMetadataDocuments);
    };
    return { fetch, createKernel };
};

const url = ClientMetadataDocumentUrl.parse(CLIENT_ID).value;

describe("Metadata documents of several kernels in one process", () => {
    it("fetches a document once for the requests of a kernel that arrive together", async () => {
        const { fetch, createKernel } = setup();
        const documents = createKernel();

        const outcomes = await Promise.all([documents.load(url), documents.load(url)]);

        expect(outcomes.every(outcome => outcome.isOk())).toBe(true);
        expect(fetch).toHaveBeenCalledTimes(1);
    });

    it("doesn't wait on a fetch that another kernel abandoned", async () => {
        const { fetch, createKernel } = setup();
        fetch.mockReturnValueOnce(new Promise(() => {}));
        void createKernel().load(url);

        const outcome = await createKernel().load(url);
        expect(outcome.isOk()).toBe(true);

        await createKernel().load(url);
        expect(fetch).toHaveBeenCalledTimes(2);
    });
});
