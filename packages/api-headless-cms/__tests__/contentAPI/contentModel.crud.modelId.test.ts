import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { useGraphQLHandler } from "../testHelpers/useGraphQLHandler";
import { CmsGroup } from "~/types";
import camelCase from "lodash/camelCase";
import upperFirst from "lodash/upperFirst";
import pluralize from "pluralize";

describe("ContentModel modelId variations", () => {
    const manageHandlerOpts = { path: "manage" };

    const { createContentModelGroupMutation, createContentModelMutation } =
        useGraphQLHandler(manageHandlerOpts);

    let contentModelGroup: CmsGroup;

    beforeEach(async () => {
        const [createCMG] = await createContentModelGroupMutation({
            data: {
                name: "Group",
                slug: "group",
                icon: "ico/ico",
                description: "description"
            }
        });
        contentModelGroup = createCMG.data.createContentModelGroup.data;
    });

    const disallowedModelIdEndings: [string, string | undefined][] = [
        ["Tab list", "tabList"],
        ["Tab list", undefined],
        ["Tab response", "tabResponse"],
        ["Tab response", undefined],
        ["Tab meta", "tabMeta"],
        ["Tab meta", undefined],
        ["Tab input", "tabInput"],
        ["Tab input", undefined],
        ["Tab sorter", "tabSorter"],
        ["Tab sorter", undefined]
    ];

    it.each(disallowedModelIdEndings)(
        "should not allow to create model with modelId that clashes with GraphQL (%s, %s) - singularApiName",
        async (name, modelId) => {
            const singularApiName = upperFirst(camelCase(modelId || name));
            const pluralApiName = pluralize(upperFirst(camelCase(`${name}Pluralized`)));
            const [response] = await createContentModelMutation({
                data: {
                    name,
                    modelId,
                    singularApiName,
                    pluralApiName,
                    group: contentModelGroup.slug
                }
            });

            expect(response).toEqual({
                data: {
                    createContentModel: {
                        data: null,
                        error: {
                            code: "Cms/Model/ValidationError",
                            data: {
                                input: singularApiName,
                                disallowedEnding: [
                                    "Response",
                                    "List",
                                    "Meta",
                                    "Input",
                                    "Sorter",
                                    "RefType"
                                ]
                            },
                            message: expect.stringMatching(
                                `Content model with singularApiName "${singularApiName}" is not allowed, as it ends in disallowed value.`
                            )
                        }
                    }
                }
            });
        }
    );

    it.each(disallowedModelIdEndings)(
        "should not allow to create model with modelId that clashes with GraphQL (%s, %s) - pluralApiName",
        async (name, modelId) => {
            const singularApiName = `${upperFirst(camelCase(modelId || name))}OkEnding`;
            const pluralApiName = upperFirst(camelCase(modelId || name));
            const [response] = await createContentModelMutation({
                data: {
                    name,
                    modelId,
                    singularApiName,
                    pluralApiName,
                    group: contentModelGroup.slug
                }
            });

            expect(response).toEqual({
                data: {
                    createContentModel: {
                        data: null,
                        error: {
                            code: "Cms/Model/ValidationError",
                            data: {
                                input: pluralApiName,
                                disallowedEnding: [
                                    "Response",
                                    "List",
                                    "Meta",
                                    "Input",
                                    "Sorter",
                                    "RefType"
                                ]
                            },
                            message: expect.stringMatching(
                                `Content model with pluralApiName "${pluralApiName}" is not allowed, as it ends in disallowed value.`
                            )
                        }
                    }
                }
            });
        }
    );
});
