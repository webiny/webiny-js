import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { beforeEach } from "vitest";
import type { Mock } from "vitest";
import { Container } from "@webiny/di";
import { EventPublisher } from "@webiny/app/features/eventPublisher/index.js";
import type { EntryInvalidField } from "~/domain/contentEntry/errors.js";
import type { CmsContentEntry } from "~/types.js";
import type { CmsModel } from "~/types.js";
import { CmsGraphQLClient } from "~/features/graphQLClient/abstractions.js";
import { EntryDataPreparer } from "~/features/contentEntry/valueTransformers/EntryDataPreparer.js";
import { ContentEntriesCacheProvider } from "./abstractions.js";
import { EntryGraphQLFields } from "./abstractions.js";
import { ContentEntriesCacheProvider as CacheProviderImpl } from "./ContentEntriesCacheProvider.js";
import { UpdateEntryFeature } from "./updateEntry/feature.js";
import { UpdateEntryUseCase } from "./updateEntry/abstractions.js";
import { PublishEntryFeature } from "./publishEntry/feature.js";
import { PublishEntryUseCase } from "./publishEntry/abstractions.js";
import { DeleteEntryFeature } from "./deleteEntry/feature.js";
import { DeleteEntryUseCase } from "./deleteEntry/abstractions.js";

const model = {
    modelId: "article",
    singularApiName: "Article",
    fields: []
} as unknown as CmsModel;

const ENTRY = {
    id: "entry-1#0001",
    entryId: "entry-1",
    values: { title: "Hello" }
} as unknown as CmsContentEntry;

const INVALID_FIELDS: EntryInvalidField[] = [
    {
        id: "f1",
        fieldId: "title",
        storageId: "text@title",
        error: "Value is required.",
        parents: []
    },
    {
        id: "f2",
        fieldId: "label",
        storageId: "text@label",
        error: "Value is too long.",
        parents: ["blocks", 0, "PageHero"]
    }
];

describe("content entry write errors", () => {
    let container: Container;
    let client: { execute: Mock };
    let publish: Mock;

    beforeEach(() => {
        container = new Container();
        client = { execute: vi.fn() };
        publish = vi.fn().mockResolvedValue(undefined);

        container.registerInstance(
            CmsGraphQLClient,
            client as unknown as CmsGraphQLClient.Interface
        );
        container.registerInstance(EntryGraphQLFields, {
            getSystemFields: () => "id",
            getValuesBlock: () => ""
        } as unknown as EntryGraphQLFields.Interface);
        container.registerInstance(EntryDataPreparer, {
            prepareEntryData: (data: Record<string, unknown>) => data
        } as unknown as EntryDataPreparer.Interface);
        container.registerInstance(EventPublisher, {
            publish
        } as unknown as EventPublisher.Interface);
        container.register(CacheProviderImpl).inSingletonScope();

        UpdateEntryFeature.register(container);
        PublishEntryFeature.register(container);
        DeleteEntryFeature.register(container);
    });

    const getCache = () => container.resolve(ContentEntriesCacheProvider).get(model.modelId);

    it("returns the API's validation error with the rejected fields when an update is rejected", async () => {
        client.execute.mockResolvedValue({
            content: {
                data: null,
                error: {
                    code: "Cms/Entry/ValidationError",
                    message: "Validation failed.",
                    data: INVALID_FIELDS
                }
            }
        });
        const useCase = container.resolve(UpdateEntryUseCase);

        const result = await useCase.execute({
            model,
            revisionId: "entry-1#0001",
            data: { title: "" }
        });

        expect(result.isFail()).toBe(true);
        const error = result.error!;
        expect(error.is("Cms/Entry/ValidationError")).toBe(true);
        if (error.is("Cms/Entry/ValidationError")) {
            expect(error.message).toBe("Validation failed.");
            expect(error.data).toEqual(INVALID_FIELDS);
        }
        expect(getCache().getItems()).toEqual([]);
        expect(publish).not.toHaveBeenCalled();
    });

    it("fails with the entry NotFound error when an update answers with no entry and no error", async () => {
        client.execute.mockResolvedValue({ content: { data: null, error: null } });
        const useCase = container.resolve(UpdateEntryUseCase);

        const result = await useCase.execute({
            model,
            revisionId: "entry-1#0001",
            data: {}
        });

        expect(result.isFail()).toBe(true);
        expect(result.error!.is("Cms/Entry/NotFound")).toBe(true);
        expect(result.error!.message).toBe(`Entry "entry-1#0001" was not found!`);
        expect(getCache().getItems()).toEqual([]);
    });

    it("caches the entry and publishes the update event when an update succeeds", async () => {
        client.execute.mockResolvedValue({ content: { data: ENTRY, error: null } });
        const useCase = container.resolve(UpdateEntryUseCase);

        const result = await useCase.execute({
            model,
            revisionId: "entry-1#0001",
            data: { title: "Hello" }
        });

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual(ENTRY);
        expect(getCache().getItems()).toEqual([ENTRY]);
        expect(publish).toHaveBeenCalledTimes(1);
    });

    it("fails with the default gateway code when the client throws a plain Error on publish", async () => {
        client.execute.mockRejectedValue(new Error("Network down"));
        const useCase = container.resolve(PublishEntryUseCase);

        const result = await useCase.execute({ model, revisionId: "entry-1#0001" });

        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("Core/Error/Unknown");
        expect(result.error!.message).toBe("Network down");
        expect(getCache().getItems()).toEqual([]);
    });

    it("keeps the code and data of an error the API returns on publish", async () => {
        const data = { reviews: [{ reviewId: "review-1" }] };
        client.execute.mockResolvedValue({
            content: {
                data: null,
                error: { code: "Workflows/Review/Active", message: "In review.", data }
            }
        });
        const useCase = container.resolve(PublishEntryUseCase);

        const result = await useCase.execute({ model, revisionId: "entry-1#0001" });

        expect(result.isFail()).toBe(true);
        const error = result.error!;
        expect(error.is("Workflows/Review/Active")).toBe(true);
        expect(error.message).toBe("In review.");
        expect(error.data).toEqual(data);
    });

    it("deletes an entry and removes it from the cache", async () => {
        getCache().addItems([ENTRY]);
        client.execute.mockResolvedValue({ content: { data: true, error: null } });
        const useCase = container.resolve(DeleteEntryUseCase);

        const result = await useCase.execute({ model, id: "entry-1" });

        expect(result.isOk()).toBe(true);
        expect(getCache().getItems()).toEqual([]);
        expect(publish).toHaveBeenCalledTimes(1);
    });

    it("keeps the entry in the cache when a delete fails", async () => {
        getCache().addItems([ENTRY]);
        client.execute.mockResolvedValue({
            content: {
                data: null,
                error: { code: "Cms/Entry/Locked", message: "Locked.", data: null }
            }
        });
        const useCase = container.resolve(DeleteEntryUseCase);

        const result = await useCase.execute({ model, id: "entry-1" });

        expect(result.isFail()).toBe(true);
        expect(result.error!.is("Cms/Entry/Locked")).toBe(true);
        expect(getCache().getItems()).toEqual([ENTRY]);
        expect(publish).not.toHaveBeenCalled();
    });
});
