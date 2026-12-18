import { describe, expect, it } from "vitest";
import { useHandler } from "~tests/testHelpers/useHandler";
import { createModelField } from "~/index";
import { createPrivateModelPlugin } from "~/plugins";
import { CreateEntryUseCase } from "~/features/contentEntry/CreateEntry/index.js";
import { CreateEntryRevisionFromUseCase } from "~/features/contentEntry/CreateEntryRevisionFrom/index.js";

/**
 * A draft can be saved without validation, so the revision a new one is created from may not be
 * valid. Creating a new revision must not require it to be: the new revision is where the values
 * get fixed. Validation runs when the caller asks for it.
 */
const noteModel = createPrivateModelPlugin({
    titleFieldId: "title",
    name: "Note",
    modelId: "note",
    fields: [
        createModelField({
            id: "title",
            list: false,
            label: "Title",
            type: "text",
            storageId: "text@title",
            fieldId: "title",
            validation: [
                {
                    name: "required",
                    message: "Title is required."
                }
            ]
        })
    ]
});

describe("create revision from an entry that does not pass validation", () => {
    const { handler, tenant } = useHandler({
        plugins: [noteModel]
    });

    const setup = async () => {
        const context = await handler({
            path: "/cms/manage/en-US",
            headers: {
                "x-webiny-cms-endpoint": "manage",
                "x-tenant": tenant.id
            }
        });
        const model = await context.cms.getModel("note");
        if (!model) {
            throw new Error(`Missing "note" model!`);
        }

        const created = await context.container
            .resolve(CreateEntryUseCase)
            .execute(model, { values: { title: "" } }, { skipValidation: true });
        if (created.isFail()) {
            throw created.error;
        }

        return {
            model,
            entry: created.value,
            createRevisionFrom: context.container.resolve(CreateEntryRevisionFromUseCase)
        };
    };

    it("should create a new revision without validating by default", async () => {
        const { model, entry, createRevisionFrom } = await setup();

        const result = await createRevisionFrom.execute(model, entry.id, {});

        expect(result.isOk()).toBe(true);
        expect(result.value).toMatchObject({
            entryId: entry.entryId,
            version: 2,
            status: "draft"
        });
        // Storages keep an empty value differently (DynamoDB as null, SQL as ""), so check it is empty.
        expect(result.value!.values.title).toBeFalsy();
    });

    it("should validate when the caller asks for it", async () => {
        const { model, entry, createRevisionFrom } = await setup();

        const result = await createRevisionFrom.execute(
            model,
            entry.id,
            {},
            { skipValidation: false }
        );

        expect(result.isFail()).toBe(true);
        expect(result.error).toMatchObject({
            code: "Cms/Entry/ValidationError",
            data: [
                {
                    fieldId: "title",
                    error: "Title is required."
                }
            ]
        });
    });
});
