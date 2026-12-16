import type { Container } from "@webiny/di";
import { CreateGroupUseCase } from "@webiny/api-headless-cms/features/contentModelGroup/CreateGroup/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import type { CmsModelFieldInput } from "@webiny/api-headless-cms/types/modelField.js";
import type { CmsModelFieldPredefinedValues } from "@webiny/api-headless-cms/types/modelField.js";
import type { CmsModelFieldValidation } from "@webiny/api-headless-cms/types/modelField.js";
import { CreateModelUseCase } from "@webiny/api-headless-cms/features/contentModel/CreateModel/index.js";

interface TestFieldInput {
    fieldId: string;
    type: string;
    label: string;
    list?: boolean;
    validation?: CmsModelFieldValidation[];
    settings?: Record<string, unknown>;
    predefinedValues?: CmsModelFieldPredefinedValues;
}

const toField = (input: TestFieldInput): CmsModelFieldInput => {
    return {
        id: input.fieldId,
        fieldId: input.fieldId,
        type: input.type,
        label: input.label,
        list: input.list,
        validation: input.validation ?? [],
        listValidation: [],
        settings: input.settings,
        predefinedValues: input.predefinedValues
    };
};

const ARTICLE_FIELDS: TestFieldInput[] = [
    { fieldId: "title", type: "text", label: "Title" },
    {
        fieldId: "slug",
        type: "text",
        label: "Slug",
        validation: [{ name: "unique", message: "Slug must be unique." }]
    },
    { fieldId: "summary", type: "long-text", label: "Summary" },
    { fieldId: "price", type: "number", label: "Price" },
    { fieldId: "featured", type: "boolean", label: "Featured" },
    {
        fieldId: "publishDate",
        type: "datetime",
        label: "Publish date",
        settings: { type: "date" }
    },
    {
        fieldId: "startTime",
        type: "datetime",
        label: "Start time",
        settings: { type: "time" }
    },
    {
        fieldId: "category",
        type: "text",
        label: "Category",
        predefinedValues: {
            enabled: true,
            values: [
                { label: "News", value: "news" },
                { label: "Guide", value: "guide" }
            ]
        }
    },
    { fieldId: "tags", type: "text", label: "Tags", list: true },
    {
        fieldId: "author",
        type: "ref",
        label: "Author",
        settings: { models: [{ modelId: "product" }] }
    }
];

const PRODUCT_FIELDS: TestFieldInput[] = [
    { fieldId: "name", type: "text", label: "Name" },
    { fieldId: "slug", type: "text", label: "Slug" }
];

const TITLE_ONLY_FIELDS: TestFieldInput[] = [{ fieldId: "title", type: "text", label: "Title" }];

interface ModelDefinition {
    modelId: string;
    name: string;
    titleFieldId: string;
    fields: TestFieldInput[];
    tags?: string[];
}

const MODELS: ModelDefinition[] = [
    { modelId: "article", name: "Article", titleFieldId: "title", fields: ARTICLE_FIELDS },
    { modelId: "product", name: "Product", titleFieldId: "name", fields: PRODUCT_FIELDS },
    {
        modelId: "draftOnly",
        name: "Draft Only",
        titleFieldId: "title",
        fields: TITLE_ONLY_FIELDS,
        tags: ["$publishing:false"]
    },
    {
        modelId: "siteConfig",
        name: "Site Config",
        titleFieldId: "title",
        fields: TITLE_ONLY_FIELDS,
        tags: ["singleEntry", "$publishing:true"]
    }
];

export type TestModels = Record<string, CmsModel>;

/** Creates one group and the DB models `article`, `product`, `draftOnly` and `siteConfig`. */
export const createModels = async (container: Container): Promise<TestModels> => {
    const group = await container.resolve(CreateGroupUseCase).execute({
        name: "Navigation CMS",
        slug: "navigation-cms",
        icon: { type: "icon", name: "fas/star" },
        description: ""
    });
    if (group.isFail()) {
        throw group.error;
    }

    const models: TestModels = {};
    for (const definition of MODELS) {
        const result = await container.resolve(CreateModelUseCase).execute({
            name: definition.name,
            modelId: definition.modelId,
            singularApiName: definition.name.replace(/\s/g, ""),
            pluralApiName: `${definition.name.replace(/\s/g, "")}s`,
            group: group.value.id,
            titleFieldId: definition.titleFieldId,
            tags: definition.tags,
            fields: definition.fields.map(toField),
            layout: definition.fields.map(field => [field.fieldId])
        });
        if (result.isFail()) {
            throw result.error;
        }
        models[definition.modelId] = result.value;
    }

    return models;
};
