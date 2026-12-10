import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import type { CmsModelAst } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModelFieldAstNode } from "@webiny/api-headless-cms/types/index.js";
import { ModelToAstConverter } from "@webiny/api-headless-cms/features/contentModel/ModelToAstConverter/index.js";
import { ModelToAstConverter as ModelToAstConverterImpl } from "@webiny/api-headless-cms/features/contentModel/ModelToAstConverter/ModelToAstConverter.js";
import { GraphQLFeature } from "@webiny/api-headless-cms/features/graphql/feature.js";
import type { FieldDescriptorDto } from "~/api/domain/FieldDescriptor.js";
import { ModelToModelFieldsMapper } from "~/api/features/captureEntryActivity/ModelToModelFieldsMapper.js";
import { field } from "./cmsModelFields.js";
import { template } from "./cmsModelFields.js";

/*
 * The mapper reads model structure directly instead of going through `ModelToAstConverter`,
 * because the converter is built from the GraphQL field-type registry and capture runs inside an
 * entry write that may happen with no schema built. The cost is two readers of model structure
 * that could drift apart, most plausibly when a field type gains children through a plugin. This
 * pins them together: which fields exist, at what paths, and which template carries which fields.
 */

/** A model with every shape that nests: object, list of objects, dynamic zone, scalars. */
const representativeModel = {
    fields: [
        field({ fieldId: "title" }),
        field({ fieldId: "count", type: "number" }),
        field({ fieldId: "published", type: "boolean" }),
        field({ fieldId: "tags", list: true }),
        field({
            fieldId: "author",
            type: "object",
            settings: {
                fields: [
                    field({ fieldId: "name" }),
                    field({
                        fieldId: "address",
                        type: "object",
                        settings: { fields: [field({ fieldId: "city" })] }
                    })
                ]
            }
        }),
        field({
            fieldId: "sections",
            type: "object",
            list: true,
            settings: {
                fields: [
                    field({ fieldId: "heading" }),
                    field({
                        fieldId: "items",
                        type: "object",
                        list: true,
                        settings: { fields: [field({ fieldId: "body" })] }
                    })
                ]
            }
        }),
        field({
            fieldId: "blocks",
            type: "dynamicZone",
            list: true,
            settings: {
                templates: [
                    template({
                        id: "hero",
                        name: "Hero",
                        fields: [
                            field({ fieldId: "headline" }),
                            field({
                                fieldId: "cta",
                                type: "object",
                                settings: { fields: [field({ fieldId: "url" })] }
                            })
                        ]
                    }),
                    template({ id: "text", name: "Text", fields: [field({ fieldId: "body" })] })
                ]
            }
        })
    ]
};

/** Structure paths as the AST sees them. A template becomes an `@<id>` segment. */
const pathsFromAst = (ast: CmsModelAst): string[] => {
    const paths: string[] = [];

    const walk = (nodes: CmsModelFieldAstNode[], prefix: string): void => {
        for (const node of nodes) {
            if (node.type === "collection") {
                walk(node.children, `${prefix}@${node.collection.id}/`);
                continue;
            }

            const path = `${prefix}${node.field.fieldId}`;
            paths.push(path);
            walk(node.children, `${path}/`);
        }
    };

    walk(ast.children, "");

    return paths.sort();
};

/** The same structure paths as the mapper sees them. */
const pathsFromDescriptors = (descriptors: FieldDescriptorDto[]): string[] => {
    const paths: string[] = [];

    const walk = (fields: FieldDescriptorDto[], prefix: string): void => {
        for (const descriptor of fields) {
            const path = `${prefix}${descriptor.fieldId}`;
            paths.push(path);

            if (descriptor.fields) {
                walk(descriptor.fields, `${path}/`);
            }

            for (const each of descriptor.templates ?? []) {
                walk(each.fields, `${path}/@${each.id}/`);
            }
        }
    };

    walk(descriptors, "");

    return paths.sort();
};

const astOf = (model: typeof representativeModel): CmsModelAst => {
    const container = new Container();
    GraphQLFeature.register(container);
    container.register(ModelToAstConverterImpl);
    return container.resolve(ModelToAstConverter).toAst(model as never);
};

describe("ModelToModelFieldsMapper agrees with ModelToAstConverter", () => {
    it("reads the same field structure for a representative model", () => {
        const descriptors = ModelToModelFieldsMapper.toDescriptors(representativeModel.fields);

        expect(pathsFromDescriptors(descriptors)).toEqual(pathsFromAst(astOf(representativeModel)));
    });

    it("reads dynamic zone templates the same way", () => {
        const templatePaths = pathsFromAst(astOf(representativeModel)).filter(path => {
            return path.includes("@");
        });

        // If the AST stopped emitting template children, both sides could agree on nothing.
        expect(templatePaths).toEqual([
            "blocks/@hero/cta",
            "blocks/@hero/cta/url",
            "blocks/@hero/headline",
            "blocks/@text/body"
        ]);
    });
});
