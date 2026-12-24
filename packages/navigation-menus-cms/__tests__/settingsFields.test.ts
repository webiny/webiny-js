import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createDecorator } from "@webiny/feature/api";
import type { Container } from "@webiny/di";
import type { ApiCoreContext } from "@webiny/api-core/types/core.js";
import { NavigationSettingsField } from "@webiny/navigation-menus/api/contracts/index.js";
import type { NavigationMenuNode } from "@webiny/navigation-menus/api/contracts/index.js";
import { GetNavigationSettingsUseCase } from "@webiny/navigation-menus/api/features/GetNavigationSettings/abstractions/index.js";
import { UpdateNavigationSettingsUseCase } from "@webiny/navigation-menus/api/features/UpdateNavigationSettings/abstractions/index.js";
import { NavigationMenuValidationError } from "@webiny/navigation-menus/api/domain/errors.js";
import { ListNavigationModelsUseCase } from "~/api/features/ListNavigationModels/abstractions/index.js";
import { createModels } from "./helpers/createModels.js";
import { useHandler } from "./helpers/useHandler.js";

let listCalls = 0;

class CountingListNavigationModels implements ListNavigationModelsUseCase.Interface {
    constructor(private readonly decoratee: ListNavigationModelsUseCase.Interface) {}

    execute: ListNavigationModelsUseCase.Interface["execute"] = () => {
        listCalls++;
        return this.decoratee.execute();
    };
}

const CountingDecorator = createDecorator({
    abstraction: ListNavigationModelsUseCase,
    decorator: CountingListNavigationModels,
    dependencies: []
});

const node = (modelId: string): NavigationMenuNode => ({
    id: "n1",
    type: "cmsEntry",
    data: { modelId },
    extensions: {},
    children: []
});

describe("CMS settings fields", () => {
    let context: ApiCoreContext;

    const save = async (global: Record<string, unknown>, language?: Record<string, unknown>) => {
        const settings = (await context.container.resolve(GetNavigationSettingsUseCase).execute())
            .value!;
        return context.container.resolve(UpdateNavigationSettingsUseCase).execute({
            hash: settings.hash,
            global,
            languages: language ? { en: language } : undefined
        });
    };

    const field = (key: string) => {
        return context.container
            .resolveAll(NavigationSettingsField)
            .find(item => item.key === key)!;
    };

    it("registers the short URL labels", () => {
        const labels = [
            "cms.entryUrlTemplate",
            "cms.modelUrlTemplate",
            "cms.models.*.entryUrlTemplate",
            "cms.models.*.modelUrlTemplate"
        ].map(key => field(key).label);

        expect(labels).toEqual([
            "Default entry URL",
            "Default model URL",
            "Entry URL",
            "Model URL"
        ]);
    });

    const warningCodes = (result: Awaited<ReturnType<typeof save>>) => {
        return result.value!.warnings.map(warning => warning.code).sort();
    };

    const errorMessages = (result: Awaited<ReturnType<typeof save>>) => {
        const error = result.error;
        if (!(error instanceof NavigationMenuValidationError)) {
            throw new Error("Expected a validation error.");
        }
        return error.data.issues.map(issue => issue.message);
    };

    beforeEach(async () => {
        listCalls = 0;
        context = await useHandler({
            navigationMenus: true,
            legacyPlugins: [
                (container: Container) => container.registerDecorator(CountingDecorator)
            ]
        }).handler();
        await createModels(context.container);
    });

    it("should save a valid per-model entry template without warnings", async () => {
        const result = await save({
            "cms.models.article.entryUrlTemplate": "/blog/{entry.values.slug}"
        });
        expect(result.isOk()).toBe(true);
        expect(result.value!.warnings).toEqual([]);
    });

    it("should reject an unknown field placeholder", async () => {
        const result = await save({
            "cms.models.article.entryUrlTemplate": "/blog/{entry.values.nope}"
        });
        expect(result.isFail()).toBe(true);
        expect(errorMessages(result)).toContain('Unknown placeholder "entry.values.nope".');
    });

    it("should reject private and missing models", async () => {
        const privateResult = await save({
            "cms.models.navCmsPrivateTest.entryUrlTemplate": "/x/{entry.id}"
        });
        expect(privateResult.isFail()).toBe(true);
        expect(errorMessages(privateResult)).toContain(
            'Model "navCmsPrivateTest" cannot be linked from menus.'
        );

        const missing = await save({ "cms.models.missing.entryUrlTemplate": "/x/{entry.id}" });
        expect(missing.isFail()).toBe(true);
        expect(errorMessages(missing)).toContain('Model "missing" cannot be linked from menus.');
    });

    it("should reject entry keys in a model template", async () => {
        const result = await save({ "cms.models.article.modelUrlTemplate": "/{entry.id}" });
        expect(result.isFail()).toBe(true);
        expect(errorMessages(result)).toContain('Unknown placeholder "entry.id".');
    });

    it("should accept a model template with modelId", async () => {
        const result = await save({ "cms.models.article.modelUrlTemplate": "/{modelId}" });
        expect(result.isOk()).toBe(true);
        const defaults = await save({ "cms.modelUrlTemplate": "/{modelId}/{language}" });
        expect(defaults.isOk()).toBe(true);
    });

    it("should warn for lastPublishedOn", async () => {
        const result = await save({
            "cms.models.article.entryUrlTemplate":
                "/{entry.lastPublishedOn:date}/{entry.values.slug}"
        });
        expect(result.isOk()).toBe(true);
        expect(warningCodes(result)).toEqual(["lastPublishedOn"]);
    });

    it("should warn for the title field and a missing unique placeholder", async () => {
        const result = await save({
            "cms.models.article.entryUrlTemplate": "/{entry.values.title}"
        });
        expect(result.isOk()).toBe(true);
        expect(warningCodes(result)).toEqual(["noUniquePlaceholder", "titleField"]);
    });

    it("should accept any entry placeholder in the generic default template", async () => {
        const result = await save({
            "cms.entryUrlTemplate": "/{modelId}/{entry.values.anything}"
        });
        expect(result.isOk()).toBe(true);
        expect(result.value!.warnings).toEqual([]);
    });

    it("should reject an unsafe template on the schema", async () => {
        const result = await save({ "cms.entryUrlTemplate": "javascript:{entry.id}" });
        expect(result.isFail()).toBe(true);
        expect(errorMessages(result)).toEqual([
            "Start with / (not // or /\\) or with http:// or https://."
        ]);
    });

    it("should validate a language-level value the same way", async () => {
        const bad = await save(
            {},
            { "cms.models.article.entryUrlTemplate": "/{entry.values.nope}" }
        );
        expect(bad.isFail()).toBe(true);

        const good = await save(
            {},
            { "cms.models.article.entryUrlTemplate": "/{entry.values.slug}" }
        );
        expect(good.isOk()).toBe(true);
        expect(good.value!.warnings).toEqual([]);
    });

    it("should read the models once for several per-model keys in one save", async () => {
        const result = await save({
            "cms.models.article.entryUrlTemplate": "/a/{entry.id}",
            "cms.models.product.entryUrlTemplate": "/p/{entry.id}"
        });
        expect(result.isOk()).toBe(true);
        expect(listCalls).toBe(1);
    });

    describe("node level", () => {
        it("should validate against the node's model", async () => {
            const entryField = field("cms.entryUrlTemplate");

            const bad = await entryField.validate!([
                {
                    key: "cms.entryUrlTemplate",
                    value: "/x/{entry.values.nope}",
                    level: "node",
                    node: node("article")
                }
            ]);
            expect(bad.map(issue => issue.severity)).toEqual(["error"]);

            const good = await entryField.validate!([
                {
                    key: "cms.entryUrlTemplate",
                    value: "/x/{entry.values.slug}",
                    level: "node",
                    node: node("article")
                }
            ]);
            expect(good).toEqual([]);
        });

        it("should validate a node of a non-eligible model as generic", async () => {
            const issues = await field("cms.entryUrlTemplate").validate!([
                {
                    key: "cms.entryUrlTemplate",
                    value: "/x/{entry.values.anything}",
                    level: "node",
                    node: node("navCmsPrivateTest")
                }
            ]);
            expect(issues.filter(issue => issue.severity === "error")).toEqual([]);
        });

        it("should read the models once for several node-level inputs", async () => {
            const issues = await field("cms.entryUrlTemplate").validate!([
                {
                    key: "cms.entryUrlTemplate",
                    value: "/x/{entry.values.slug}",
                    level: "node",
                    node: node("article")
                },
                {
                    key: "cms.entryUrlTemplate",
                    value: "/x/{entry.values.name}",
                    level: "node",
                    node: node("product")
                }
            ]);
            expect(issues.filter(issue => issue.severity === "error")).toEqual([]);
            expect(listCalls).toBe(1);
        });

        it("should not read the models without a node-level input", async () => {
            const issues = await field("cms.entryUrlTemplate").validate!([
                { key: "cms.entryUrlTemplate", value: "/x/{entry.id}", level: "global" }
            ]);
            expect(issues).toEqual([]);
            expect(listCalls).toBe(0);
        });
    });
});
