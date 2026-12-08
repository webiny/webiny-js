import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { useGraphQLHandler } from "../testHelpers/useGraphQLHandler";
import { CmsGroupPlugin } from "~/plugins/CmsGroupPlugin";
import { createPrivateModelPlugin } from "~/plugins/CmsModelPlugin";
import type { CmsGroup } from "~/types";
import type { CmsGroupCreateInput } from "~/types";
import type { CmsModel } from "~/types";
import type { CreateContentModelMutationVariables } from "~tests/testHelpers/graphql/contentModel";
import { createModelField } from "~/utils/createModelField.js";

const privateGroup = new CmsGroupPlugin({
    isPrivate: true,
    name: "Private Group",
    slug: "private-group",
    icon: {
        type: "pri/pri",
        value: "pri/pri",
        name: "pri/pri"
    },
    description: "Private group description",
    id: "privateGroupId123456789"
});

const privateAuthorsModel = createPrivateModelPlugin({
    modelId: "author",
    name: "Authors",
    fields: [
        createModelField({
            id: "title",
            storageId: "text@title",
            fieldId: "title",
            type: "text",
            label: "Title"
        })
    ],
    titleFieldId: "title"
});

describe("Private Groups and Models", function () {
    const manageHandlerOpts = {
        path: "manage",
        plugins: [privateGroup, privateAuthorsModel]
    };

    const {
        createContentModelGroupMutation,
        listContentModelGroupsQuery,
        createContentModelMutation,
        listContentModelsQuery
    } = useGraphQLHandler(manageHandlerOpts);

    const createGroup = async (data: CmsGroupCreateInput): Promise<CmsGroup> => {
        const [createResponse] = await createContentModelGroupMutation({
            data
        });
        return createResponse.data.createContentModelGroup.data;
    };

    const createBlogGroup = () => {
        return createGroup({
            name: "Blog",
            slug: "blog",
            description: "Blog group description",
            icon: {
                name: "def/def",
                type: "def/def",
                value: "def/def"
            }
        });
    };
    const createShopGroup = () => {
        return createGroup({
            name: "Shop",
            slug: "shop",
            description: "Shop group description",
            icon: {
                name: "def/def",
                type: "def/def",
                value: "def/def"
            }
        });
    };

    const createModel = async (
        data: CreateContentModelMutationVariables["data"]
    ): Promise<CmsModel> => {
        const [createResponse] = await createContentModelMutation({
            data
        });
        return createResponse.data.createContentModel.data;
    };

    const createAnimalsModel = (group: CmsGroup) => {
        return createModel({
            name: "Animals",
            modelId: "animals",
            singularApiName: "Animal",
            pluralApiName: "Animals",
            group: group.slug,
            description: "Animals model",
            layout: [],
            fields: [],
            titleFieldId: ""
        });
    };

    it("should not have private group in the list", async () => {
        const blogGroup = await createBlogGroup();
        const shopGroup = await createShopGroup();

        const [response] = await listContentModelGroupsQuery();

        expect(response).toMatchObject({
            data: {
                listContentModelGroups: {
                    data: [
                        {
                            id: blogGroup.id
                        },
                        {
                            id: shopGroup.id
                        }
                    ],
                    error: null
                }
            }
        });
        expect(response.data.listContentModelGroups.data).toHaveLength(2);
    });

    it("should not have private model in the list", async () => {
        const blogGroup = await createBlogGroup();
        const animalsModel = await createAnimalsModel(blogGroup);

        const [response] = await listContentModelsQuery();

        expect(response).toEqual({
            data: {
                listContentModels: {
                    data: [animalsModel],
                    error: null
                }
            }
        });
    });
});
