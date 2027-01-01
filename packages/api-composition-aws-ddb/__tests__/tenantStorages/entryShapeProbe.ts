import { vi } from "vitest";
import { createRegisterExtensionPlugin } from "@webiny/handler";
import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { TenantScope } from "@webiny/api-core/exports/api/tenancy.js";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/abstractions.js";
import { CreateEntryRevisionFromUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntryRevisionFrom/abstractions.js";
import { DeleteEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/abstractions.js";
import { PublishEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/PublishEntry/abstractions.js";
import { UnpublishEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UnpublishEntry/abstractions.js";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/abstractions.js";
import { CreateModelUseCase } from "@webiny/api-headless-cms/features/contentModel/CreateModel/abstractions.js";
import { CreateGroupUseCase } from "@webiny/api-headless-cms/features/contentModelGroup/CreateGroup/abstractions.js";

const field = (type: string, fieldId: string, config: Record<string, unknown> = {}) => ({
    id: fieldId,
    fieldId,
    storageId: `${type}@${fieldId}`,
    type,
    label: fieldId,
    ...config
});

const nestedFields = [
    field("long-text", "notes"),
    field("text", "name"),
    field("datetime", "when", { settings: { type: "date" } })
];
const nestedSettings = { fields: nestedFields, layout: [["name"], ["when"], ["notes"]] };
const templates = [
    {
        id: "hero",
        name: "Hero",
        gqlTypeName: "Hero",
        icon: "far/clock",
        description: "",
        tags: [],
        ...nestedSettings
    }
];

/*
 * One field of every type, except encrypted text: it's encrypted the same way on both storages, but
 * to a different text every time.
 */
const fields = [
    field("text", "title"),
    field("text", "tags", { list: true }),
    field("long-text", "body"),
    field("long-text", "bodies", { list: true }),
    field("text:compressed", "packed"),
    field("json", "config"),
    field("rich-text", "content"),
    field("rich-text", "contents", { list: true }),
    field("number", "price"),
    field("number", "sizes", { list: true }),
    field("boolean", "active"),
    field("datetime", "day", { settings: { type: "date" } }),
    field("datetime", "moment", { settings: { type: "dateTimeWithoutTimezone" } }),
    field("datetime", "zoned", { settings: { type: "dateTimeWithTimezone" } }),
    field("file", "image"),
    field("ref", "related", { settings: { models: [{ modelId: "article" }] } }),
    field("object", "address", { settings: nestedSettings }),
    field("object", "addresses", { list: true, settings: nestedSettings }),
    field("dynamicZone", "hero", { settings: { templates } }),
    field("dynamicZone", "sections", { list: true, settings: { templates } }),
    field("text", "missing"),
    field("text", "blank")
];

const richText = (text: string) => ({
    state: { root: { children: [{ text }] } },
    html: `<p>${text}</p>`
});

const createValues = (title: string) => ({
    title,
    tags: ["one", "two"],
    body: "A longer text",
    bodies: ["First text", "Second text"],
    packed: "A text its field compresses",
    config: { theme: "dark", sizes: [1, 2] },
    content: richText("Hello"),
    contents: [richText("First"), richText("Second")],
    price: 12.5,
    sizes: [1, 0, -3],
    active: false,
    day: "2026-02-03",
    moment: "2026-02-03T04:05:06.000Z",
    zoned: "2026-02-03T04:05:06+01:00",
    image: "https://example.com/image.png",
    related: { modelId: "article", id: "single#0001" },
    address: { _id: "address-1", name: "Home", when: "2026-01-01" },
    addresses: [
        { _id: "address-2", name: "Work", when: "2026-01-02", notes: "Nested text" },
        { _id: "address-3", name: "Other", when: null }
    ],
    hero: { _id: "hero-1", _templateId: "hero", name: "Hero", when: "2026-01-03" },
    sections: [
        {
            _id: "section-1",
            _templateId: "hero",
            name: "Section",
            when: "2026-01-04",
            notes: "Nested text"
        }
    ],
    missing: null,
    blank: ""
});

/*
 * Writes the same entries, with the same ids and dates, in the tenant of the request. Only the
 * tenant and the storage it runs on differ between two calls.
 */
class EntryShapeSchema implements GraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("tests/entryShapeProbe");

    async execute(builder: GraphQLSchemaFactory.SchemaBuilder) {
        builder.addTypeDefs(/* GraphQL */ `
            extend type Mutation {
                writeShapeEntries: Boolean!
            }
        `);

        builder.addResolver({
            path: "Mutation.writeShapeEntries",
            dependencies: [TenantScope],
            resolver: (scope: TenantScope.Interface) => async () => {
                const identity = scope.resolve(IdentityContext);
                await identity.withoutAuthorization(() => writeEntries(scope));
                return true;
            }
        });

        return builder;
    }
}

const writeEntries = async (scope: TenantScope.Interface) => {
    let minute = 0;
    /* Every edit has a date of its own, the same in both tenants. */
    const edit = async <T>(run: () => Promise<{ isFail(): boolean; value: T; error: unknown }>) => {
        vi.setSystemTime(new Date(Date.UTC(2026, 0, 1, 12, minute++)));
        const result = await run();
        if (result.isFail()) {
            throw result.error;
        }
        return result.value;
    };

    const group = await edit(() =>
        scope.resolve(CreateGroupUseCase).execute({ name: "Shape", slug: "shape" })
    );
    const model = await edit(() =>
        scope.resolve(CreateModelUseCase).execute({
            name: "Article",
            modelId: "article",
            singularApiName: "Article",
            pluralApiName: "Articles",
            group: group.id,
            fields,
            layout: fields.map(({ id }) => [id]),
            titleFieldId: "title"
        } as never)
    );

    const create = scope.resolve(CreateEntryUseCase);
    const update = scope.resolve(UpdateEntryUseCase);
    const createRevision = scope.resolve(CreateEntryRevisionFromUseCase);
    const publish = scope.resolve(PublishEntryUseCase);
    const unpublish = scope.resolve(UnpublishEntryUseCase);
    const remove = scope.resolve(DeleteEntryUseCase);

    const createEntry = (id: string, input: Record<string, unknown> = {}) =>
        edit(() => create.execute(model, { id, values: createValues(id), ...input } as never));

    /* The one the others refer to. */
    await createEntry("single", { values: { ...createValues("single"), related: null } });

    /* Revision 1 was published, 2 is published, 3 is the latest draft. */
    await createEntry("revisions", { location: { folderId: "folder-1" } });
    await edit(() => publish.execute(model, "revisions#0001"));
    await edit(() => createRevision.execute(model, "revisions#0001", {} as never));
    await edit(() => publish.execute(model, "revisions#0002"));
    await edit(() => createRevision.execute(model, "revisions#0002", {} as never));
    await edit(() =>
        update.execute(model, "revisions#0003", { values: createValues("Edited") } as never)
    );

    await createEntry("unpublished");
    await edit(() => publish.execute(model, "unpublished#0001"));
    await edit(() => unpublish.execute(model, "unpublished#0001"));

    /* In the bin, with a published revision that isn't the latest one. */
    await createEntry("binned");
    await edit(() => publish.execute(model, "binned#0001"));
    await edit(() => createRevision.execute(model, "binned#0001", {} as never));
    await edit(() => remove.execute(model, "binned", { permanently: false }));
};

export const entryShapeProbe = createRegisterExtensionPlugin(({ container }) => {
    container.register(
        GraphQLSchemaFactory.createImplementation({
            implementation: EntryShapeSchema,
            dependencies: []
        })
    );
});
