import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CmsGroup } from "~/types";
import { useGraphQLHandler } from "../testHelpers/useGraphQLHandler";
import { setupGroupAndModels } from "~tests/testHelpers/setup.js";

describe("content model create validation test", () => {
    const manager = useGraphQLHandler({ path: "manage" });

    let contentModelGroup: CmsGroup;

    beforeEach(async () => {
        const result = await setupGroupAndModels({
            manager,
            models: undefined
        });
        contentModelGroup = result.group;
    });

    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it("should return the invalid fields when the singular API name is not valid", async () => {
        const [response] = await manager.createContentModelMutation({
            data: {
                name: "Bad",
                modelId: "bad",
                singularApiName: "badSingular",
                pluralApiName: "BadPlurals",
                group: contentModelGroup.slug
            }
        });

        const error = response.data.createContentModel.error;

        expect(error.code).toBe("Cms/Model/ValidationError");
        expect(Object.keys(error.data.invalidFields)).toContain("singularApiName");
        expect(error.data.invalidFields.singularApiName.message).toContain(
            `The Singular API Name value "badSingular" is not valid`
        );
    });

    // Production builds the content API without graphql's checks, but saving a model still needs them.
    it.each(["development", "production"])(
        "should refuse to save a model with the fields title and title_not: %s",
        async env => {
            vi.stubEnv("NODE_ENV", env);
            vi.stubEnv("DEBUG", "undefined");

            const createField = (fieldId: string) => ({
                id: fieldId,
                fieldId,
                storageId: `text@${fieldId}`,
                type: "text",
                label: fieldId
            });
            const [createResponse] = await manager.createContentModelMutation({
                data: {
                    name: "Article",
                    modelId: "article",
                    singularApiName: "Article",
                    pluralApiName: "Articles",
                    group: contentModelGroup.slug,
                    fields: [createField("title")],
                    layout: [["title"]]
                }
            });
            expect(createResponse.data.createContentModel.error).toBeNull();

            const [updateResponse] = await manager.updateContentModelMutation({
                modelId: "article",
                data: {
                    fields: [createField("title"), createField("title_not")],
                    layout: [["title"], ["title_not"]]
                }
            });

            const { data, error } = updateResponse.data.updateContentModel;
            expect(data).toBeNull();
            expect(error.code).toBe("Cms/Model/ValidationError");

            const [getResponse] = await manager.getContentModelQuery({ modelId: "article" });
            const savedFields = getResponse.data.getContentModel.data.fields;
            expect(savedFields.map((field: { fieldId: string }) => field.fieldId)).toEqual([
                "title"
            ]);
        }
    );
});
