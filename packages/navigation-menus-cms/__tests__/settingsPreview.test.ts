import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createDecorator } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import type { Container } from "@webiny/di";
import type { ApiCoreContext } from "@webiny/api-core/types/core.js";
import type { CmsEntry } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import { GetPublishedEntriesByIdsUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetPublishedEntriesByIds/index.js";
import { UnpublishEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UnpublishEntry/index.js";
import { createEntry } from "./helpers/createEntry.js";
import { createModels } from "./helpers/createModels.js";
import type { TestModels } from "./helpers/createModels.js";
import { useHandler } from "./helpers/useHandler.js";
import { PRIVATE_TEST_MODEL_ID } from "./helpers/PrivateTestModel.js";

const PLACEHOLDERS = /* GraphQL */ `
    query Placeholders($key: String!, $context: JSON) {
        navigationMenus {
            listSettingPlaceholders(key: $key, context: $context) {
                data {
                    key
                    label
                    kind
                    uniquePerEntry
                }
                error {
                    code
                    message
                }
            }
        }
    }
`;

const PREVIEW = /* GraphQL */ `
    query Preview($key: String!, $value: String!, $context: JSON) {
        navigationMenus {
            previewSetting(key: $key, value: $value, context: $context) {
                data {
                    url
                    reason
                    placeholder
                    errors
                    warnings {
                        code
                        message
                    }
                }
                error {
                    code
                    message
                }
            }
        }
    }
`;

interface PlaceholderItem {
    key: string;
}

interface WarningItem {
    code: string;
}

const ENTRY_KEY = "cms.entryUrlTemplate";
const ARTICLE_KEY = "cms.models.article.entryUrlTemplate";

class ProductEntryForAnyId implements GetPublishedEntriesByIdsUseCase.Interface {
    constructor(private readonly decoratee: GetPublishedEntriesByIdsUseCase.Interface) {}

    async execute<T extends CmsEntry["values"]>(
        ...args: Parameters<GetPublishedEntriesByIdsUseCase.Interface["execute"]>
    ) {
        const result = await this.decoratee.execute<T>(...args);
        if (result.isFail()) {
            return result;
        }
        return Result.ok(result.value.map(entry => ({ ...entry, modelId: "product" })));
    }
}

const WrongModelDecorator = createDecorator({
    abstraction: GetPublishedEntriesByIdsUseCase,
    decorator: ProductEntryForAnyId,
    dependencies: []
});

const run = async (
    handler: ReturnType<typeof useHandler>,
    query: string,
    variables: Record<string, unknown>
) => {
    const [response] = await handler.invoke({ body: { query, variables } });
    return response.data.navigationMenus;
};

describe("CMS settings placeholders and preview", () => {
    let handler: ReturnType<typeof useHandler>;
    let context: ApiCoreContext;
    let models: TestModels;
    let firstEntryId: string;

    const placeholders = async (key: string, ctx?: Record<string, unknown>) => {
        const data = await run(handler, PLACEHOLDERS, { key, context: ctx });
        return data.listSettingPlaceholders;
    };

    const preview = async (key: string, value: string, ctx?: Record<string, unknown>) => {
        const data = await run(handler, PREVIEW, { key, value, context: ctx });
        return data.previewSetting;
    };

    const publishArticle = (title: string, slug: string) => {
        return createEntry(context.container, {
            model: models.article,
            values: { title, slug },
            publish: true
        });
    };

    beforeEach(async () => {
        handler = useHandler({ navigationMenus: true });
        context = await handler.handler();
        models = await createModels(context.container);
        const first = await publishArticle("First", "first-article");
        firstEntryId = first.entryId;
        await publishArticle("Second", "second-article");
        await createEntry(context.container, {
            model: models.product,
            values: { name: "Phone", slug: "phone" }
        });
    });

    describe("placeholders", () => {
        it("should list the model keys for a per-model entry key", async () => {
            const result = await placeholders(ARTICLE_KEY);
            expect(result.error).toBeNull();
            const slug = result.data.find(
                (item: PlaceholderItem) => item.key === "entry.values.slug"
            );
            expect(slug).toEqual({
                key: "entry.values.slug",
                label: "Slug",
                kind: "text",
                uniquePerEntry: true
            });
        });

        it("should ignore context.modelId for a per-model key", async () => {
            const result = await placeholders(ARTICLE_KEY, { modelId: "product" });
            const keys = result.data.map((item: PlaceholderItem) => item.key);
            expect(keys).toContain("entry.values.slug");
            expect(keys).not.toContain("entry.values.name");
        });

        it("should use context.modelId for the default entry key", async () => {
            const result = await placeholders(ENTRY_KEY, { modelId: "product" });
            const keys = result.data.map((item: PlaceholderItem) => item.key);
            expect(keys).toContain("entry.values.name");
            expect(keys).not.toContain("entry.values.title");
        });

        it("should list the generic keys without a model", async () => {
            const result = await placeholders(ENTRY_KEY);
            expect(result.data.map((item: PlaceholderItem) => item.key)).toEqual([
                "modelId",
                "language",
                "entry.id",
                "entry.entryId",
                "entry.createdOn",
                "entry.firstPublishedOn",
                "entry.lastPublishedOn"
            ]);
        });

        it("should list only model keys for model templates", async () => {
            const result = await placeholders("cms.models.article.modelUrlTemplate");
            expect(result.data.map((item: PlaceholderItem) => item.key)).toEqual([
                "modelId",
                "language"
            ]);
            const defaults = await placeholders("cms.modelUrlTemplate");
            expect(defaults.data).toHaveLength(2);
        });

        it("should answer not found for private, missing and non-eligible models", async () => {
            const privateModel = await placeholders(ENTRY_KEY, { modelId: PRIVATE_TEST_MODEL_ID });
            expect(privateModel.error.code).toBe("NavigationMenusCms/Model/NotFound");
            const missing = await placeholders(ENTRY_KEY, { modelId: "missing" });
            expect(missing.error.code).toBe("NavigationMenusCms/Model/NotFound");
            const draftOnly = await placeholders("cms.models.draftOnly.entryUrlTemplate");
            expect(draftOnly.error.code).toBe("NavigationMenusCms/Model/NotFound");
        });

        it("should return the CMS error for an identity without model access", async () => {
            const limited = useHandler({
                navigationMenus: true,
                permissions: [{ name: "navigationMenus.settings", rwd: "r" }]
            });
            const data = await run(limited, PLACEHOLDERS, { key: ARTICLE_KEY });
            expect(data.listSettingPlaceholders.error.code).toBe("Cms/Model/NotAuthorized");
        });
    });

    describe("preview", () => {
        it("should render the latest published entry", async () => {
            const result = await preview(ARTICLE_KEY, "/blog/{entry.values.slug}");
            expect(result.error).toBeNull();
            expect(result.data).toEqual({
                url: "/blog/second-article",
                reason: null,
                placeholder: null,
                errors: [],
                warnings: []
            });
        });

        it("should render a chosen entry", async () => {
            const result = await preview(ARTICLE_KEY, "/blog/{entry.values.slug}", {
                entryId: firstEntryId
            });
            expect(result.data.url).toBe("/blog/first-article");
        });

        it("should use the context model for the default template", async () => {
            const result = await preview(ENTRY_KEY, "/{modelId}/{entry.values.slug}", {
                modelId: "article"
            });
            expect(result.data.url).toBe("/article/second-article");
        });

        it("should use the model of the key and ignore context.modelId", async () => {
            const result = await preview(ARTICLE_KEY, "/blog/{entry.values.slug}", {
                modelId: "product"
            });
            expect(result.data.url).toBe("/blog/second-article");
        });

        it("should report a missing model for an entry template", async () => {
            const result = await preview(ENTRY_KEY, "/x/{entry.id}");
            expect(result.data.reason).toBe("missingValue");
            expect(result.data.placeholder).toBe("modelId");
            expect(result.data.url).toBeNull();
        });

        it("should report no entry for a model without published entries", async () => {
            const result = await preview(ENTRY_KEY, "/p/{entry.values.slug}", {
                modelId: "product"
            });
            expect(result.data.reason).toBe("noEntry");
        });

        it("should not use an unpublished entry", async () => {
            const published = await createEntry(context.container, {
                model: models.product,
                values: { name: "Tablet", slug: "tablet" },
                publish: true
            });
            const unpublished = await context.container
                .resolve(UnpublishEntryUseCase)
                .execute(models.product, published.id);
            expect(unpublished.isOk()).toBe(true);
            const result = await preview(ENTRY_KEY, "/p/{entry.values.slug}", {
                modelId: "product"
            });
            expect(result.data.reason).toBe("noEntry");
        });

        it("should answer not found for a non-eligible context model", async () => {
            const result = await preview(ENTRY_KEY, "/x/{entry.id}", { modelId: "draftOnly" });
            expect(result.error.code).toBe("NavigationMenusCms/Model/NotFound");
            const missing = await preview(ENTRY_KEY, "/x/{entry.id}", { modelId: "missing" });
            expect(missing.error.code).toBe("NavigationMenusCms/Model/NotFound");
        });

        it("should require a language for {language}", async () => {
            const result = await preview(ARTICLE_KEY, "/{language}/{entry.values.slug}");
            expect(result.data.reason).toBe("noLanguage");
            const withLanguage = await preview(ARTICLE_KEY, "/{language}/{entry.values.slug}", {
                language: "en"
            });
            expect(withLanguage.data.url).toBe("/en/second-article");
        });

        it("should report invalid templates without rendering", async () => {
            const result = await preview(ARTICLE_KEY, "/x/{entry.values.nope}");
            expect(result.data.reason).toBe("invalidTemplate");
            expect(result.data.errors).toContain('Unknown placeholder "entry.values.nope".');
            expect(result.data.url).toBeNull();
        });

        it("should return warnings together with the url", async () => {
            const result = await preview(
                ARTICLE_KEY,
                "/{entry.lastPublishedOn:date}/{entry.values.slug}"
            );
            expect(result.data.url).toMatch(/^\/\d{4}-\d{2}-\d{2}\/second-article$/);
            expect(result.data.warnings.map((item: WarningItem) => item.code)).toEqual([
                "lastPublishedOn"
            ]);
        });

        it("should reject a template with an unsafe start", async () => {
            const result = await preview(ENTRY_KEY, "javascript:{entry.id}", {
                modelId: "article"
            });
            expect(result.data.reason).toBe("invalidTemplate");
            expect(result.data.url).toBeNull();
        });

        it("should preview a model template without an entry", async () => {
            const result = await preview("cms.models.article.modelUrlTemplate", "/m/{modelId}");
            expect(result.data.url).toBe("/m/article");
            const defaults = await preview("cms.modelUrlTemplate", "/m/{modelId}", {
                modelId: "product"
            });
            expect(defaults.data.url).toBe("/m/product");
            const noModel = await preview("cms.modelUrlTemplate", "/m/{modelId}");
            expect(noModel.data.reason).toBe("missingValue");
            expect(noModel.data.placeholder).toBe("modelId");
        });

        it("should reject entry keys in a model template", async () => {
            const result = await preview("cms.models.article.modelUrlTemplate", "/{entry.id}");
            expect(result.data.reason).toBe("invalidTemplate");
        });

        it("should answer not found for a private model", async () => {
            const result = await preview("cms.models.navCmsPrivateTest.modelUrlTemplate", "/m");
            expect(result.error.code).toBe("NavigationMenusCms/Model/NotFound");
        });

        it("should return the CMS error for an identity without model access", async () => {
            const limited = useHandler({
                navigationMenus: true,
                permissions: [{ name: "navigationMenus.settings", rwd: "r" }]
            });
            const data = await run(limited, PREVIEW, {
                key: ARTICLE_KEY,
                value: "/b/{entry.values.slug}"
            });
            expect(data.previewSetting.error.code).toBe("Cms/Model/NotAuthorized");
        });

        it("should return the CMS error for an identity without entry read access", async () => {
            const limited = useHandler({
                navigationMenus: true,
                permissions: [
                    { name: "navigationMenus.settings", rwd: "r" },
                    { name: "cms.contentModel", rwd: "r" },
                    { name: "cms.contentModelGroup", rwd: "r" }
                ]
            });
            const data = await run(limited, PREVIEW, {
                key: ARTICLE_KEY,
                value: "/b/{entry.values.slug}"
            });
            expect(data.previewSetting.data).toBeNull();
            expect(data.previewSetting.error.code).toBe("Cms/Entry/NotAuthorized");
        });

        it("should return the CMS error for a chosen entry without entry read access", async () => {
            const limited = useHandler({
                navigationMenus: true,
                permissions: [
                    { name: "navigationMenus.settings", rwd: "r" },
                    { name: "cms.contentModel", rwd: "r" },
                    { name: "cms.contentModelGroup", rwd: "r" }
                ]
            });
            const data = await run(limited, PREVIEW, {
                key: ARTICLE_KEY,
                value: "/b/{entry.values.slug}",
                context: { entryId: firstEntryId }
            });
            expect(data.previewSetting.data).toBeNull();
            expect(data.previewSetting.error.code).toBe("Cms/Entry/NotAuthorized");
        });

        it("should drop an entry of another model returned for a chosen id", async () => {
            const wrong = useHandler({
                navigationMenus: true,
                legacyPlugins: [
                    (container: Container) => container.registerDecorator(WrongModelDecorator)
                ]
            });
            const data = await run(wrong, PREVIEW, {
                key: ARTICLE_KEY,
                value: "/b/{entry.values.slug}",
                context: { entryId: firstEntryId }
            });
            expect(data.previewSetting.data.reason).toBe("noEntry");
        });
    });
});
