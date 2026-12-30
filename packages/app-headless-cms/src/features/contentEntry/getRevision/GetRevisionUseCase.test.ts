import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { GetEntryGateway } from "~/features/contentEntry/getEntry/abstractions.js";
import { ContentEntriesCacheProvider } from "~/features/contentEntry/abstractions.js";
import type { CmsModel } from "~/types.js";
import { GetRevisionFeature } from "./feature.js";

const model = { modelId: "article" } as CmsModel;

const setup = (entry: unknown) => {
    const container = new Container();
    const cache = { addItems: vi.fn() };
    container.registerInstance(GetEntryGateway, {
        execute: async () => entry
    } as unknown as GetEntryGateway.Interface);
    container.registerInstance(ContentEntriesCacheProvider, {
        get: () => cache
    } as unknown as ContentEntriesCacheProvider.Interface);
    GetRevisionFeature.register(container);
    const { useCase } = GetRevisionFeature.resolve(container);
    return { useCase, cache };
};

describe("GetRevisionUseCase", () => {
    it("returns the revision and leaves the entries list cache alone", async () => {
        const entry = { id: "e1#0001", entryId: "e1", values: { title: "Old" } };
        const { useCase, cache } = setup(entry);

        const result = await useCase.execute({ model, id: "e1#0001" });

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual(entry);
        expect(cache.addItems).not.toHaveBeenCalled();
    });

    it("fails with not found when the API returns no revision", async () => {
        const { useCase } = setup(null);

        const result = await useCase.execute({ model, id: "e1#0009" });

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("Cms/Entry/NotFound");
    });
});
