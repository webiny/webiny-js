import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { beforeEach } from "vitest";
import type { Mock } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsContentEntry } from "~/types.js";
import type { CmsModel } from "~/types.js";
import { CmsGraphQLClient } from "~/features/graphQLClient/abstractions.js";
import { ContentEntriesCacheProvider } from "./abstractions.js";
import { EntryGraphQLFields } from "./abstractions.js";
import { ContentEntriesCacheProvider as ContentEntriesCacheProviderImpl } from "./ContentEntriesCacheProvider.js";
import { GetEntryFeature } from "./getEntry/feature.js";
import { GetEntryUseCase } from "./getEntry/abstractions.js";
import { ListEntriesFeature } from "./listEntries/feature.js";
import { ListEntriesUseCase } from "./listEntries/abstractions.js";
import { SearchContentEntriesFeature } from "./searchContentEntries/feature.js";
import { SearchContentEntriesUseCase } from "./searchContentEntries/abstractions.js";
import { BulkActionFeature } from "./bulkAction/feature.js";
import { BulkActionUseCase } from "./bulkAction/abstractions.js";

const model = {
    modelId: "article",
    singularApiName: "Article",
    pluralApiName: "Articles",
    tags: [],
    fields: []
} as unknown as CmsModel;

const ENTRY = { id: "entry-1#0001", entryId: "entry-1", values: {} } as unknown as CmsContentEntry;
const META = { cursor: null, hasMoreItems: false, totalCount: 1 };

describe("content entry read errors", () => {
    let container: Container;
    let client: { execute: Mock };

    beforeEach(() => {
        container = new Container();
        client = { execute: vi.fn() };
        container.registerInstance(
            CmsGraphQLClient,
            client as unknown as CmsGraphQLClient.Interface
        );
        container.registerInstance(EntryGraphQLFields, {
            getSystemFields: () => "id entryId",
            getValuesBlock: () => ""
        } as unknown as EntryGraphQLFields.Interface);
        container.register(ContentEntriesCacheProviderImpl).inSingletonScope();

        GetEntryFeature.register(container);
        ListEntriesFeature.register(container);
        SearchContentEntriesFeature.register(container);
        BulkActionFeature.register(container);
    });

    const cachedEntries = () =>
        container.resolve(ContentEntriesCacheProvider).get(model.modelId).getItems();

    it("getEntry fails with the entry NotFound error when the API answers with no entry", async () => {
        client.execute.mockResolvedValue({ content: { data: null, error: null } });

        const result = await container.resolve(GetEntryUseCase).execute({ model, id: "missing" });

        expect(result.isFail()).toBe(true);
        if (result.isFail()) {
            expect(result.error.is("Cms/Entry/NotFound")).toBe(true);
            expect(result.error.message).toBe('Entry "missing" was not found!');
        }
        expect(cachedEntries()).toEqual([]);
    });

    it("getEntry fails with the API's code and message when the API answers with an error", async () => {
        client.execute.mockResolvedValue({
            content: {
                data: null,
                error: { code: "Cms/Entry/NotAuthorized", message: "Not authorized!", data: null }
            }
        });

        const result = await container.resolve(GetEntryUseCase).execute({ model, id: ENTRY.id });

        expect(result.isFail()).toBe(true);
        if (result.isFail()) {
            expect(result.error).toBeInstanceOf(DomainError);
            expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
            expect(result.error.is("Cms/Entry/NotAuthorized")).toBe(true);
            expect(result.error.message).toBe("Not authorized!");
        }
    });

    it("listEntries fills the cache on success", async () => {
        client.execute.mockResolvedValue({ content: { data: [ENTRY], meta: META, error: null } });

        const result = await container.resolve(ListEntriesUseCase).execute({ model });

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual({ data: [ENTRY], meta: META });
        expect(cachedEntries()).toEqual([ENTRY]);
    });

    it("listEntries leaves the cache untouched when it fails", async () => {
        client.execute.mockResolvedValue({
            content: {
                data: null,
                meta: null,
                error: { code: "Cms/Entry/NotAuthorized", message: "Not authorized!", data: null }
            }
        });

        const result = await container.resolve(ListEntriesUseCase).execute({ model });

        expect(result.isFail()).toBe(true);
        if (result.isFail()) {
            expect(result.error.is("Cms/Entry/NotAuthorized")).toBe(true);
        }
        expect(cachedEntries()).toEqual([]);
    });

    it("searchContentEntries fails with the default gateway code when the client throws", async () => {
        client.execute.mockRejectedValue(new Error("Network error: offline"));

        const result = await container
            .resolve(SearchContentEntriesUseCase)
            .execute({ modelIds: ["article"], query: "a" });

        expect(result.isFail()).toBe(true);
        if (result.isFail()) {
            expect(result.error.is("Core/Error/Unknown")).toBe(true);
            expect(result.error.message).toBe("Network error: offline");
        }
    });

    it("bulkAction keeps the error envelope's code and data", async () => {
        const data = { issues: [{ code: "DISCOUNT_TOO_HIGH" }] };
        client.execute.mockResolvedValue({
            content: {
                data: null,
                error: { code: "DISCOUNT_REJECTED", message: "Discount rejected.", data }
            }
        });

        const result = await container
            .resolve(BulkActionUseCase)
            .execute({ model, action: "ApplyDiscount", data: { percent: 90 } });

        expect(result.isFail()).toBe(true);
        if (result.isFail()) {
            expect(result.error.is("DISCOUNT_REJECTED")).toBe(true);
            expect(result.error.message).toBe("Discount rejected.");
            expect(result.error.data).toEqual(data);
        }
    });
});
