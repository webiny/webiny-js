import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { CmsContext } from "~/types";
import type { CmsModel } from "~/types";
import { useHandler } from "~tests/testHelpers/useHandler";
import { ModelFactory } from "~/features/modelBuilder/index.js";
import { ModelsProvider } from "~/features/modelBuilder/index.js";
import { GetModelUseCase } from "~/features/contentModel/GetModel/index.js";
import { CreateEntryUseCase } from "~/features/contentEntry/CreateEntry/index.js";
import { EntryAfterCreateEventHandler } from "~/features/contentEntry/CreateEntry/index.js";
import { EntryBeforeCreateEventHandler } from "~/features/contentEntry/CreateEntry/index.js";
import { EntryAfterUpdateEventHandler } from "~/features/contentEntry/UpdateEntry/index.js";
import { EntryBeforeUpdateEventHandler } from "~/features/contentEntry/UpdateEntry/index.js";
import { UpdateEntryUseCase } from "~/features/contentEntry/UpdateEntry/index.js";
import { EntryAfterPublishEventHandler } from "~/features/contentEntry/PublishEntry/index.js";
import { EntryBeforePublishEventHandler } from "~/features/contentEntry/PublishEntry/index.js";
import { PublishEntryUseCase } from "~/features/contentEntry/PublishEntry/index.js";
import { DeleteEntryUseCase } from "~/features/contentEntry/DeleteEntry/index.js";
import { EntryAfterDeleteEventHandler } from "~/features/contentEntry/DeleteEntry/index.js";
import { EntryBeforeDeleteEventHandler } from "~/features/contentEntry/DeleteEntry/index.js";
import { DuplicateEntryUseCase } from "~/features/contentEntry/DuplicateEntry/index.js";
import { EntryAfterDuplicateEventHandler } from "~/features/contentEntry/DuplicateEntry/index.js";
import { EntryBeforeDuplicateEventHandler } from "~/features/contentEntry/DuplicateEntry/index.js";
import { GetEntryByIdUseCase } from "~/features/contentEntry/GetEntryById/index.js";
import type { Container } from "@webiny/di";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";

const PRIVATE_WITH_EVENTS = "privateWithEvents";
const PRIVATE_WITHOUT_EVENTS = "privateWithoutEvents";
const PUBLIC_WITH_SETTING = "publicWithSetting";

class TestModelsImpl implements ModelFactory.Interface {
    public async execute(builder: ModelFactory.Builder) {
        return [
            builder
                .private({ modelId: PRIVATE_WITH_EVENTS, name: "Private With Events" })
                .fields(fields => ({ title: fields.text().label("Title") })),
            builder
                .private({
                    modelId: PRIVATE_WITHOUT_EVENTS,
                    name: "Private Without Events",
                    lifecycleEvents: false
                })
                .fields(fields => ({ title: fields.text().label("Title") })),
            builder
                .public({
                    modelId: PUBLIC_WITH_SETTING,
                    name: "Public With Setting",
                    group: "ungrouped"
                })
                // The flag is only honored for private models.
                .settings({ lifecycleEvents: false })
                .fields(fields => ({ title: fields.text().label("Title") }))
        ] as any;
    }
}

const TestModels = ModelFactory.createImplementation({
    implementation: TestModelsImpl,
    dependencies: []
});

const handlers = [
    EntryBeforeCreateEventHandler,
    EntryAfterCreateEventHandler,
    EntryBeforeUpdateEventHandler,
    EntryAfterUpdateEventHandler,
    EntryBeforePublishEventHandler,
    EntryAfterPublishEventHandler,
    EntryBeforeDeleteEventHandler,
    EntryAfterDeleteEventHandler,
    EntryBeforeDuplicateEventHandler,
    EntryAfterDuplicateEventHandler
];

describe("Private model lifecycle events", () => {
    let context: CmsContext;
    let events: Record<string, string[]>;

    beforeEach(async () => {
        events = {};

        const { handler } = useHandler({
            plugins: [
                (container: Container) => {
                    container.register(TestModels);
                    for (const abstraction of handlers) {
                        container.registerFactory(abstraction as any, () => ({
                            async handle(event: any) {
                                const { modelId } = event.payload.model;
                                events[modelId] = [...(events[modelId] || []), event.eventType];
                            }
                        }));
                    }
                }
            ]
        });

        context = await handler({
            path: "/cms/manage",
            headers: {
                "x-tenant": "root",
                "x-webiny-cms-endpoint": "manage"
            }
        });
    });

    const getModel = async (modelId: string): Promise<CmsModel> => {
        const result = await context.container.resolve(GetModelUseCase).execute(modelId);
        return result.value;
    };

    /**
     * Runs create -> update -> publish -> duplicate -> delete, and returns the entry ID.
     */
    const runLifecycle = async (model: CmsModel) => {
        const { container } = context;

        return container.resolve(IdentityContext).withoutAuthorization(async () => {
            const created = await container
                .resolve(CreateEntryUseCase)
                .execute(model, { values: { title: "Entry" } });
            expect(created.isOk()).toBe(true);

            const updated = await container
                .resolve(UpdateEntryUseCase)
                .execute(model, created.value.id, { values: { title: "Entry updated" } });
            expect(updated.isOk()).toBe(true);

            const published = await container
                .resolve(PublishEntryUseCase)
                .execute(model, created.value.id);
            expect(published.isOk()).toBe(true);

            const fetched = await container
                .resolve(GetEntryByIdUseCase)
                .execute(model, created.value.id);
            expect(fetched.value.values.title).toBe("Entry updated");
            expect(fetched.value.status).toBe("published");

            const duplicated = await container
                .resolve(DuplicateEntryUseCase)
                .execute(model, created.value.id);
            expect(duplicated.isOk()).toBe(true);

            const deleted = await container
                .resolve(DeleteEntryUseCase)
                .execute(model, created.value.entryId, { permanently: true });
            expect(deleted.isOk()).toBe(true);

            return created.value;
        });
    };

    it("should store the flag in private model settings", async () => {
        const models = await context.container.resolve(ModelsProvider).list("root");

        const withEvents = models.find(m => m.modelId === PRIVATE_WITH_EVENTS);
        const withoutEvents = models.find(m => m.modelId === PRIVATE_WITHOUT_EVENTS);

        expect(withEvents?.settings?.lifecycleEvents).toBeUndefined();
        expect(withoutEvents?.isPrivate).toBe(true);
        expect(withoutEvents?.settings?.lifecycleEvents).toBe(false);
    });

    it("should publish lifecycle events for a private model by default", async () => {
        const model = await getModel(PRIVATE_WITH_EVENTS);
        await runLifecycle(model);

        expect(events[PRIVATE_WITH_EVENTS]).toEqual([
            "Cms/Entry/BeforeCreate",
            "Cms/Entry/AfterCreate",
            "Cms/Entry/BeforeUpdate",
            "Cms/Entry/AfterUpdate",
            "Cms/Entry/BeforePublish",
            "Cms/Entry/AfterPublish",
            // Duplicating creates a brand-new draft entry through the regular create flow,
            // so the create events fire (for the duplicate) in between the duplicate events.
            "Cms/Entry/BeforeDuplicate",
            "Cms/Entry/BeforeCreate",
            "Cms/Entry/AfterCreate",
            "Cms/Entry/AfterDuplicate",
            "Cms/Entry/BeforeDelete",
            "Cms/Entry/AfterDelete"
        ]);
    });

    it("should not publish lifecycle events for a private model with lifecycleEvents: false", async () => {
        const model = await getModel(PRIVATE_WITHOUT_EVENTS);
        await runLifecycle(model);

        expect(events[PRIVATE_WITHOUT_EVENTS]).toBeUndefined();
    });

    it("should ignore the lifecycleEvents setting on public models", async () => {
        const model = await getModel(PUBLIC_WITH_SETTING);
        await runLifecycle(model);

        expect(events[PUBLIC_WITH_SETTING]).toHaveLength(12);
    });
});
