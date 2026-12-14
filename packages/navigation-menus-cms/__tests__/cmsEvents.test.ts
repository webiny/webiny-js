import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Container } from "@webiny/di";
import type { ApiCoreContext } from "@webiny/api-core/types/core.js";
import { NavigationMenuWatchTrigger } from "@webiny/navigation-menus/api/contracts/index.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { CreateModelUseCase } from "@webiny/api-headless-cms/features/contentModel/CreateModel/index.js";
import { CreateModelFromUseCase } from "@webiny/api-headless-cms/features/contentModel/CreateModelFrom/index.js";
import { UpdateModelUseCase } from "@webiny/api-headless-cms/features/contentModel/UpdateModel/index.js";
import { DeleteModelUseCase } from "@webiny/api-headless-cms/features/contentModel/DeleteModel/index.js";
import { DeleteEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { MoveEntryToBinUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { DeleteMultipleEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteMultipleEntries/index.js";
import { DeleteEntryRevisionUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntryRevision/index.js";
import { CreateEntryRevisionFromUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntryRevisionFrom/index.js";
import { MoveEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/MoveEntry/index.js";
import { PublishEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/PublishEntry/index.js";
import { RepublishEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/RepublishEntry/index.js";
import { RestoreEntryFromBinUseCase } from "@webiny/api-headless-cms/features/contentEntry/RestoreEntryFromBin/index.js";
import { UnpublishEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UnpublishEntry/index.js";
import { createModels } from "./helpers/createModels.js";
import type { TestModels } from "./helpers/createModels.js";
import { createEntry } from "./helpers/createEntry.js";
import { PRIVATE_TEST_MODEL_ID } from "./helpers/PrivateTestModel.js";
import { useHandler } from "./helpers/useHandler.js";

let triggered: string[][] = [];

class RecordingWatchTrigger implements NavigationMenuWatchTrigger.Interface {
    async execute(watchIds: string[]): Promise<void> {
        triggered.push(watchIds);
    }
}

interface UnwrappableResult<T> {
    isFail(): boolean;
    error?: unknown;
    value?: T;
}

const unwrap = <T>(result: UnwrappableResult<T>): T => {
    if (result.isFail()) {
        throw result.error;
    }
    return result.value as T;
};

describe("CMS events trigger navigation menu rebuilds", () => {
    let context: ApiCoreContext;
    let models: TestModels;

    const createArticle = async (publish = true) => {
        return createEntry(context.container, {
            model: models.article,
            values: { title: "Hello", slug: `hello-${Math.random().toString(36).slice(2)}` },
            publish
        });
    };

    const createModelInput = (modelId: string, tags?: string[]) => ({
        name: modelId,
        modelId,
        singularApiName: `${modelId[0].toUpperCase()}${modelId.slice(1)}`,
        pluralApiName: `${modelId[0].toUpperCase()}${modelId.slice(1)}s`,
        group: models.article.group,
        titleFieldId: "title",
        tags,
        fields: [
            {
                id: "title",
                fieldId: "title",
                type: "text",
                label: "Title",
                validation: [],
                listValidation: []
            }
        ],
        layout: [["title"]]
    });

    beforeEach(async () => {
        triggered = [];
        context = await useHandler({
            legacyPlugins: [
                (container: Container) => {
                    container.registerInstance(
                        NavigationMenuWatchTrigger,
                        new RecordingWatchTrigger()
                    );
                }
            ]
        }).handler();
        models = await createModels(context.container);
        triggered = [];
    });

    it("should trigger on publish", async () => {
        const entry = await createArticle(false);
        triggered = [];

        unwrap(
            await context.container.resolve(PublishEntryUseCase).execute(models.article, entry.id)
        );

        expect(triggered).toEqual([[`cms:entry:${entry.entryId}`, "cms:model:article"]]);
    });

    it("should trigger on unpublish and on republish", async () => {
        const entry = await createArticle();
        triggered = [];

        unwrap(
            await context.container.resolve(UnpublishEntryUseCase).execute(models.article, entry.id)
        );
        expect(triggered).toEqual([[`cms:entry:${entry.entryId}`, "cms:model:article"]]);

        unwrap(
            await context.container.resolve(PublishEntryUseCase).execute(models.article, entry.id)
        );
        triggered = [];
        unwrap(
            await context.container.resolve(RepublishEntryUseCase).execute(models.article, entry.id)
        );
        expect(triggered).toEqual([[`cms:entry:${entry.entryId}`, "cms:model:article"]]);
    });

    it("should trigger on move to bin, restore and permanent delete", async () => {
        const entry = await createArticle();
        triggered = [];

        unwrap(
            await context.container.resolve(MoveEntryToBinUseCase).execute(models.article, entry.id)
        );
        expect(triggered).toEqual([[`cms:entry:${entry.entryId}`, "cms:model:article"]]);

        triggered = [];
        unwrap(
            await context.container
                .resolve(RestoreEntryFromBinUseCase)
                .execute(models.article, entry.id)
        );
        expect(triggered).toEqual([[`cms:entry:${entry.entryId}`, "cms:model:article"]]);

        triggered = [];
        unwrap(
            await context.container
                .resolve(DeleteEntryUseCase)
                .execute(models.article, entry.id, { permanently: true })
        );
        expect(triggered).toEqual([[`cms:entry:${entry.entryId}`, "cms:model:article"]]);
    });

    it("should trigger once with every id on a bulk delete", async () => {
        const entries = [await createArticle(), await createArticle(), await createArticle()];
        triggered = [];

        unwrap(
            await context.container
                .resolve(DeleteMultipleEntriesUseCase)
                .execute(models.article, { entries: entries.map(entry => entry.id) })
        );

        expect(triggered).toHaveLength(1);
        expect([...triggered[0]].sort()).toEqual(
            [...entries.map(entry => `cms:entry:${entry.entryId}`), "cms:model:article"].sort()
        );
    });

    it("should trigger on move with the model id only", async () => {
        const entry = await createArticle();
        triggered = [];

        unwrap(
            await context.container
                .resolve(MoveEntryUseCase)
                .execute(models.article, entry.id, "other-folder")
        );

        expect(triggered).toEqual([["cms:model:article"]]);
    });

    it("should not trigger when a draft revision is deleted, and trigger for the published one", async () => {
        const entry = await createArticle();
        const draft = unwrap(
            await context.container
                .resolve(CreateEntryRevisionFromUseCase)
                .execute(models.article, entry.id, { values: {} })
        );
        triggered = [];

        unwrap(
            await context.container
                .resolve(DeleteEntryRevisionUseCase)
                .execute(models.article, draft.id)
        );
        expect(triggered).toEqual([]);

        unwrap(
            await context.container
                .resolve(DeleteEntryRevisionUseCase)
                .execute(models.article, entry.id)
        );
        expect(triggered).toEqual([[`cms:entry:${entry.entryId}`, "cms:model:article"]]);
    });

    it("should not trigger for private, single entry or non publishing models", async () => {
        const privateModel = unwrap(
            await context.container.resolve(GetModelUseCase).execute(PRIVATE_TEST_MODEL_ID)
        );
        const privateEntry = await createEntry(context.container, {
            model: privateModel,
            values: { title: "Secret" }
        });
        const draftEntry = await createEntry(context.container, {
            model: models.draftOnly,
            values: { title: "Draft" }
        });
        triggered = [];

        unwrap(
            await context.container
                .resolve(PublishEntryUseCase)
                .execute(privateModel, privateEntry.id)
        );
        unwrap(
            await context.container
                .resolve(MoveEntryUseCase)
                .execute(models.draftOnly, draftEntry.id, "other-folder")
        );
        unwrap(
            await context.container
                .resolve(MoveEntryToBinUseCase)
                .execute(models.draftOnly, draftEntry.id)
        );

        expect(triggered).toEqual([]);
    });

    it("should not trigger when a single entry model entry is published", async () => {
        const latest = await createEntry(context.container, {
            model: models.siteConfig,
            values: { title: "Config" },
            publish: true
        });
        expect(latest.id).toBeTruthy();

        expect(triggered).toEqual([]);
    });

    it("should trigger on a model update", async () => {
        const model = models.article;
        unwrap(
            await context.container.resolve(UpdateModelUseCase).execute(model.modelId, {
                name: "Article renamed",
                fields: model.fields,
                layout: model.layout
            })
        );

        expect(triggered).toEqual([["cms:modelDef:article"]]);
    });

    it("should trigger when an update makes a model ineligible", async () => {
        const model = models.article;
        unwrap(
            await context.container.resolve(UpdateModelUseCase).execute(model.modelId, {
                fields: model.fields,
                layout: model.layout,
                tags: [...(model.tags ?? []), "$publishing:false"]
            })
        );

        expect(triggered).toEqual([["cms:modelDef:article"]]);
    });

    it("should not trigger when a non eligible model is updated", async () => {
        const model = models.draftOnly;
        unwrap(
            await context.container.resolve(UpdateModelUseCase).execute(model.modelId, {
                name: "Renamed",
                fields: model.fields,
                layout: model.layout
            })
        );

        expect(triggered).toEqual([]);
    });

    it("should trigger on model create only for an eligible model", async () => {
        unwrap(
            await context.container
                .resolve(CreateModelUseCase)
                .execute(createModelInput("newEligible"))
        );
        expect(triggered).toEqual([["cms:modelDef:newEligible"]]);

        triggered = [];
        unwrap(
            await context.container
                .resolve(CreateModelUseCase)
                .execute(createModelInput("newHidden", ["$publishing:false"]))
        );
        expect(triggered).toEqual([]);
    });

    it("should trigger on model create from", async () => {
        const source = models.article;

        unwrap(
            await context.container
                .resolve(CreateModelFromUseCase)
                .execute(source.modelId, createModelInput("clonedArticle"))
        );

        expect(triggered).toEqual([["cms:modelDef:clonedArticle"]]);
    });

    it("should trigger on model delete", async () => {
        const created = unwrap(
            await context.container
                .resolve(CreateModelUseCase)
                .execute(createModelInput("emptyModel"))
        );
        triggered = [];

        unwrap(await context.container.resolve(DeleteModelUseCase).execute(created.modelId));

        expect(triggered).toEqual([["cms:modelDef:emptyModel"]]);
    });
});
