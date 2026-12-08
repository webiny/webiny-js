import { GetModelUseCase } from "~/features/contentModel/GetModel/index.js";
import { ModelToAstConverter } from "~/features/contentModel/ModelToAstConverter/index.js";
import { useHandler } from "~tests/testHelpers/useHandler";
import models, { createModelPlugins } from "~tests/contentAPI/mocks/contentModels";
import { ModelFieldTraverser } from "~/utils";
import type { CmsContext } from "~/types";
import { pageModel } from "~tests/contentAPI/mocks/pageWithDynamicZonesModel";
import type { CmsModelInput } from "~/plugins";
import { createModelPlugin } from "~/plugins";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";

describe("model field traverser", () => {
    const { handler } = useHandler({
        plugins: [
            ...createModelPlugins(models.map(model => model.modelId)),
            createModelPlugin(pageModel as unknown as CmsModelInput)
        ]
    });

    let context: CmsContext;
    let converter: ModelToAstConverter.Interface;

    beforeEach(async () => {
        context = await handler({
            path: "/cms/manage/en-US",
            headers: {
                "x-tenant": "root"
            }
        });
        converter = context.container.resolve(ModelToAstConverter);
    });

    it("should properly traverse through model fields - product", async () => {
        const model = (await context.container.resolve(GetModelUseCase).execute("product")).value;
        const ast = converter.toAst(model);
        const traverser = new ModelFieldTraverser();

        const result: string[] = [];

        traverser.traverse(ast, ({ field, path }) => {
            const ref = field.settings?.models
                ? `#R#${field.settings.models
                      .map(m => m.modelId)
                      .sort()
                      .join(",")}`
                : "";
            result.push(`${field.type}@${path.join(".")}#${field.list ? "m" : "s"}${ref}`);
        });

        expect(result).toEqual([
            "text@title#s",
            "ref@category#s#R#category",
            "number@price#s",
            "boolean@inStock#s",
            "number@itemsInStock#s",
            "datetime@availableOn#s",
            "text@color#s",
            "text@availableSizes#m",
            "file@image#s",
            "rich-text@richText#s",
            "object@variant#s",
            "text@variant.name#s",
            "number@variant.price#s",
            "file@variant.images#m",
            "ref@variant.category#s#R#category",
            "object@variant.options#m",
            "text@variant.options.name#s",
            "number@variant.options.price#s",
            "file@variant.options.image#s",
            "ref@variant.options.category#s#R#category",
            "ref@variant.options.categories#m#R#category",
            "long-text@variant.options.longText#m",
            "object@fieldsObject#s",
            "text@fieldsObject.text#s"
        ]);
    });

    // TODO: update the test
    it("should properly traverse through model fields - page builder", async () => {
        const model = (await context.container.resolve(GetModelUseCase).execute(pageModel.modelId))
            .value;
        const ast = converter.toAst(model);
        const traverser = new ModelFieldTraverser();

        const result: string[] = [];

        traverser.traverse(ast, ({ field, path }) => {
            const ref = field.settings?.models
                ? `#R#${field.settings.models
                      .map(m => m.modelId)
                      .sort()
                      .join(",")}`
                : "";
            result.push(`${field.type}@${path.join(".")}#${field.list ? "m" : "s"}${ref}`);
        });

        expect(result.sort()).toEqual([
            "datetime@content.content.date#s",
            "datetime@content.content.dateTimeWithTimezone#s",
            "datetime@content.content.dateTimeWithoutTimezone#s",
            "datetime@content.content.nestedObject.objectNestedObject.date#s",
            "datetime@content.content.nestedObject.objectNestedObject.dateTimeWithTimezone#s",
            "datetime@content.content.nestedObject.objectNestedObject.dateTimeWithoutTimezone#s",
            "datetime@content.content.nestedObject.objectNestedObject.time#s",
            "datetime@content.content.time#s",
            "datetime@objective.objective.nestedObject.objectNestedObject.date#s",
            "datetime@objective.objective.nestedObject.objectNestedObject.dateTimeWithTimezone#s",
            "datetime@objective.objective.nestedObject.objectNestedObject.dateTimeWithoutTimezone#s",
            "datetime@objective.objective.nestedObject.objectNestedObject.time#s",
            "dynamicZone@content#m",
            "dynamicZone@content.content#m",
            "dynamicZone@content.content#m",
            "dynamicZone@content.content#m",
            "dynamicZone@content.content#m",
            "dynamicZone@content.content.dynamicZone#s",
            "dynamicZone@content.content.dynamicZone.dynamicZone#s",
            "dynamicZone@content.content.emptyDynamicZone#s",
            "dynamicZone@ghostObject.emptyDynamicZone#s",
            "dynamicZone@header#s",
            "dynamicZone@header.header#s",
            "dynamicZone@header.header#s",
            "dynamicZone@objective#s",
            "dynamicZone@objective.objective#s",
            "dynamicZone@reference#s",
            "dynamicZone@reference.reference#s",
            "dynamicZone@references1#s",
            "dynamicZone@references1.references1#s",
            "dynamicZone@references2#m",
            "dynamicZone@references2.references2#m",
            "file@header.header.image#s",
            "long-text@content.content.text#s",
            "object@content.content.nestedObject#s",
            "object@content.content.nestedObject.objectNestedObject#m",
            "object@ghostObject#s",
            "object@objective.objective.nestedObject#s",
            "object@objective.objective.nestedObject.objectNestedObject#m",
            "ref@content.content.author#s#R#author",
            "ref@content.content.authors#m#R#author",
            "ref@content.content.dynamicZone.dynamicZone.authors#m#R#author",
            "ref@reference.reference.author#s#R#author",
            "ref@references1.references1.authors#m#R#author",
            "ref@references2.references2.author#s#R#author",
            "rich-text@objective.objective.nestedObject.objectBody#s",
            "text@content.content.nestedObject.objectNestedObject.nestedObjectNestedTitle#s",
            "text@content.content.nestedObject.objectTitle#s",
            "text@content.content.title#s",
            "text@header.header.title#s",
            "text@header.header.title#s",
            "text@objective.objective.nestedObject.objectNestedObject.nestedObjectNestedTitle#s",
            "text@objective.objective.nestedObject.objectTitle#s"
        ]);
    });
});
