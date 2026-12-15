import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createDecorator } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import type { Container } from "@webiny/di";
import type { ApiCoreContext } from "@webiny/api-core/types/core.js";
import { ListModelsUseCase } from "@webiny/api-headless-cms/features/contentModel/ListModels/index.js";
import { ModelPersistenceError } from "@webiny/api-headless-cms/domain/contentModel/errors.js";
import { CmsNavigationEntriesError } from "~/api/domain/errors.js";
import { NavigationModel } from "~/api/domain/NavigationModel.js";
import { ListNavigationModelsUseCase } from "~/api/features/ListNavigationModels/abstractions/index.js";
import { createModels } from "./helpers/createModels.js";
import { publishSingletonEntry } from "./helpers/createEntry.js";
import { useHandler } from "./helpers/useHandler.js";

let failStorage = false;

class FailingListModels implements ListModelsUseCase.Interface {
    constructor(private readonly decoratee: ListModelsUseCase.Interface) {}

    execute: ListModelsUseCase.Interface["execute"] = params => {
        if (failStorage) {
            return Promise.resolve(
                Result.fail(new ModelPersistenceError(new Error("Storage down")))
            );
        }
        return this.decoratee.execute(params);
    };
}

const FailingDecorator = createDecorator({
    abstraction: ListModelsUseCase,
    decorator: FailingListModels,
    dependencies: []
});

describe("NavigationModel.isEligible", () => {
    it("should exclude a singleton model, even when it publishes", () => {
        expect(
            NavigationModel.isEligible({
                isPrivate: false,
                tags: ["singleEntry", "$publishing:true"]
            })
        ).toBe(false);
    });

    it("should exclude a private model", () => {
        expect(NavigationModel.isEligible({ isPrivate: true, tags: [] })).toBe(false);
    });

    it("should exclude a model with publishing disabled", () => {
        expect(NavigationModel.isEligible({ isPrivate: false, tags: ["$publishing:false"] })).toBe(
            false
        );
    });

    it("should include a regular model", () => {
        expect(NavigationModel.isEligible({ isPrivate: false, tags: ["type:model"] })).toBe(true);
        expect(NavigationModel.isEligible({ isPrivate: false })).toBe(true);
    });
});

describe("ListNavigationModelsUseCase", () => {
    let context: ApiCoreContext;

    const list = () => context.container.resolve(ListNavigationModelsUseCase).execute();

    beforeEach(async () => {
        failStorage = false;
        context = await useHandler({
            legacyPlugins: [(container: Container) => container.registerDecorator(FailingDecorator)]
        }).handler();
        await createModels(context.container);
    });

    it("should return only models eligible for navigation menus", async () => {
        const result = await list();

        expect(result.isOk()).toBe(true);
        const ids = result.value!.map(model => model.modelId);
        expect(ids).toContain("article");
        expect(ids).toContain("product");
        expect(ids).not.toContain("navCmsPrivateTest");
        expect(ids).not.toContain("draftOnly");
        expect(ids).not.toContain("siteConfig");
    });

    it("should keep the singleton and publishing tags on DB models, and publish the singleton", async () => {
        const result = await context.container.resolve(ListModelsUseCase).execute();
        const siteConfig = result.value!.find(model => model.modelId === "siteConfig")!;
        const draftOnly = result.value!.find(model => model.modelId === "draftOnly")!;
        expect(siteConfig.tags).toEqual(
            expect.arrayContaining(["singleEntry", "$publishing:true"])
        );
        expect(draftOnly.tags).toContain("$publishing:false");

        const published = await publishSingletonEntry(context.container, siteConfig);
        expect(published.status).toBe("published");
    });

    it("should return the same list for an identity without CMS permissions", async () => {
        const limited = await useHandler({
            identity: { id: "limited", type: "admin", displayName: "Limited" },
            permissions: []
        }).handler();

        const direct = await limited.container.resolve(ListModelsUseCase).execute();
        expect(direct.isFail()).toBe(true);
        expect(direct.error?.code).toBe("Cms/Model/NotAuthorized");

        const result = await limited.container.resolve(ListNavigationModelsUseCase).execute();

        expect(result.isOk()).toBe(true);
        expect(result.value!.map(model => model.modelId).sort()).toEqual(["article", "product"]);
    });

    it("should return an error Result when the model list fails", async () => {
        failStorage = true;

        const result = await list();

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(CmsNavigationEntriesError);
        expect(result.error?.message).toBe("Storage down");
    });
});
