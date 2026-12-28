import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Result } from "@webiny/feature/api";
import type { ApiCoreContext } from "@webiny/api-core/types/core.js";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import type { NavigationMenuNode } from "@webiny/navigation-menus/api/contracts/index.js";
import { CreateModelUseCase } from "@webiny/api-headless-cms/features/contentModel/CreateModel/index.js";
import { UpdateModelUseCase } from "@webiny/api-headless-cms/features/contentModel/UpdateModel/index.js";
import { UnpublishEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UnpublishEntry/index.js";
import { CreateMenuUseCase } from "@webiny/navigation-menus/api/features/CreateMenu/abstractions/index.js";
import { PublishMenuUseCase } from "@webiny/navigation-menus/api/features/PublishMenu/abstractions/index.js";
import { GetWebsiteMenuUseCase } from "@webiny/navigation-menus/api/features/GetWebsiteMenu/abstractions.js";
import { GetMenuBuildStatusUseCase } from "@webiny/navigation-menus/api/features/GetMenuBuildStatus/abstractions.js";
import { GetNavigationSettingsUseCase } from "@webiny/navigation-menus/api/features/GetNavigationSettings/abstractions/index.js";
import { UpdateNavigationSettingsUseCase } from "@webiny/navigation-menus/api/features/UpdateNavigationSettings/abstractions/index.js";
import type { BuildGroupTaskInput } from "@webiny/navigation-menus/api/features/BuildGroupTask/types.js";
import { runBuildTask } from "@webiny/navigation-menus/testing/index.js";
import type { NoopTaskService } from "@webiny/navigation-menus/testing/index.js";
import { createModels } from "./../helpers/createModels.js";
import type { TestModels } from "./../helpers/createModels.js";
import { createEntry } from "./../helpers/createEntry.js";
import { createLanguage } from "./../helpers/createLanguage.js";
import { useHandler } from "./../helpers/useHandler.js";

const MAIN_SLUG = "main";
const GERMAN_SLUG = "main-de";

describe("CMS node types in a menu build", () => {
    let context: ApiCoreContext;
    let models: TestModels;

    const unwrap = <T, E>(result: Result<T, E>): T => {
        if (result.isFail()) {
            throw result.error;
        }
        return result.value;
    };

    const tasks = () => context.container.resolve(TaskService) as unknown as NoopTaskService;

    const buildLatestTriggered = async () => {
        const triggered = tasks().triggered;
        const latest = triggered[triggered.length - 1];
        const input = latest.input as BuildGroupTaskInput;
        return runBuildTask(context.container, { input });
    };

    const triggeredGroups = (since: number) => {
        return tasks()
            .triggered.slice(since)
            .map(task => {
                const input = task.input as BuildGroupTaskInput;
                return input.groupKey;
            });
    };

    const buildTriggeredSince = async (since: number) => {
        const inputs = new Map<string, BuildGroupTaskInput>();
        for (const task of tasks().triggered.slice(since)) {
            const input = task.input as BuildGroupTaskInput;
            inputs.set(input.groupKey, input);
        }
        for (const input of inputs.values()) {
            await runBuildTask(context.container, { input });
        }
    };

    const readMenu = async (slug: string, language?: string) => {
        return unwrap(
            await context.container.resolve(GetWebsiteMenuUseCase).execute({ slug, language })
        );
    };

    const createNodes = (): NavigationMenuNode[] => [
        {
            id: "entry-node",
            type: "cmsEntry",
            title: "Entry A",
            data: { modelId: "article", entryId: entryA },
            extensions: {},
            children: []
        },
        {
            id: "model-node",
            type: "cmsModel",
            title: "Articles",
            data: { modelId: "article" },
            extensions: {},
            children: []
        },
        {
            id: "more-node",
            type: "cmsEntryList",
            title: "More",
            data: { modelId: "article", where: { slug_startsWith: "b" } },
            expandPlacement: "children",
            extensions: {},
            children: []
        },
        {
            id: "retired-node",
            type: "cmsEntryList",
            title: "Retired",
            data: { modelId: "retired" },
            expandPlacement: "children",
            extensions: {},
            children: []
        }
    ];

    const publishMenu = async (slug: string, tree: NavigationMenuNode[], language?: string) => {
        const created = unwrap(
            await context.container
                .resolve(CreateMenuUseCase)
                .execute({ title: slug, slug, language, tree })
        );
        unwrap(
            await context.container
                .resolve(PublishMenuUseCase)
                .execute({ revisionId: created.menu.id, token: created.token })
        );
        return created.menu;
    };

    let entryA = "";
    let entryR = "";

    beforeEach(async () => {
        context = await useHandler({ navigationMenus: true, languages: true }).handler();
        models = await createModels(context.container);

        const retired = unwrap(
            await context.container.resolve(CreateModelUseCase).execute({
                name: "Retired",
                modelId: "retired",
                singularApiName: "Retired",
                pluralApiName: "Retireds",
                group: models.article.group,
                titleFieldId: "title",
                fields: [
                    {
                        id: "title",
                        fieldId: "title",
                        type: "text",
                        label: "Title",
                        validation: [],
                        listValidation: []
                    }
                ],
                layout: [["title"]]
            })
        );
        models.retired = retired;

        const a = await createEntry(context.container, {
            model: models.article,
            values: { title: "A", slug: "a" },
            publish: true
        });
        await createEntry(context.container, {
            model: models.article,
            values: { title: "B", slug: "b" },
            publish: true
        });
        const r = await createEntry(context.container, {
            model: retired,
            values: { title: "R" },
            publish: true
        });
        entryA = a.entryId;
        entryR = r.entryId;

        const settings = unwrap(
            await context.container.resolve(GetNavigationSettingsUseCase).execute()
        );
        unwrap(
            await context.container.resolve(UpdateNavigationSettingsUseCase).execute({
                hash: settings.hash,
                global: {
                    "cms.models.article.entryUrlTemplate": "/blog/{entry.values.slug}",
                    "cms.modelUrlTemplate": "/{modelId}",
                    "cms.entryUrlTemplate": "/all/{entry.entryId}"
                },
                languages: { de: { "cms.entryUrlTemplate": "/de/news/{entry.entryId}" } }
            })
        );
        await createLanguage(context, { name: "German", code: "de" });
    });

    it("should build CMS nodes and rebuild when the CMS changes", async () => {
        const menu = await publishMenu(MAIN_SLUG, createNodes());
        const mainGroup = triggeredGroups(0)[triggeredGroups(0).length - 1];

        const first = await buildLatestTriggered();
        expect(first[first.length - 1].status).toBe("done");

        const built = await readMenu(MAIN_SLUG);
        expect(built.nodes.map(node => node.path)).toEqual(["/blog/a", "/article", null, null]);
        const more = built.nodes.find(node => node.id === "more-node");
        expect(more?.title).toBe("More");
        expect(more?.children.map(child => child.path)).toEqual(["/blog/b"]);
        const retiredNode = built.nodes.find(node => node.id === "retired-node");
        expect(retiredNode?.title).toBe("Retired");
        expect(retiredNode?.children.map(child => child.path)).toEqual([`/all/${entryR}`]);

        // The model stops being eligible.
        const retired = models.retired;
        const triggeredBeforeRetire = tasks().triggered.length;
        unwrap(
            await context.container.resolve(UpdateModelUseCase).execute(retired.modelId, {
                fields: retired.fields,
                layout: retired.layout,
                tags: [...(retired.tags ?? []), "$publishing:false"]
            })
        );
        expect(triggeredGroups(triggeredBeforeRetire)).toContain(mainGroup);
        await buildTriggeredSince(triggeredBeforeRetire);

        const afterRetire = await readMenu(MAIN_SLUG);
        const retiredAfter = afterRetire.nodes.find(node => node.id === "retired-node");
        expect(retiredAfter).toBeUndefined();
        expect(JSON.stringify(afterRetire)).not.toContain(entryR);

        // A language default beats the global per-model template.
        await publishMenu(
            GERMAN_SLUG,
            createNodes().filter(node => node.id !== "retired-node"),
            "de"
        );
        await buildLatestTriggered();
        const german = await readMenu(GERMAN_SLUG, "de");
        expect(german.nodes.find(node => node.id === "entry-node")?.path).toBe(
            `/de/news/${entryA}`
        );

        // Unpublishing an entry rebuilds the group.
        const triggeredBeforeUnpublish = tasks().triggered.length;
        const latestA = unwrap(
            await context.container
                .resolve(UnpublishEntryUseCase)
                .execute(models.article, `${entryA}#0001`)
        );
        expect(latestA.entryId).toBe(entryA);
        expect(triggeredGroups(triggeredBeforeUnpublish)).toContain(mainGroup);
        await buildTriggeredSince(triggeredBeforeUnpublish);
        const afterUnpublish = await readMenu(MAIN_SLUG);
        expect(afterUnpublish.nodes.some(node => node.id === "entry-node")).toBe(false);
        expect(afterUnpublish.nodes.some(node => node.id === "model-node")).toBe(true);

        // Removing a field triggers, reports a code change and invalidates the query.
        const article = models.article;
        const triggeredBeforeFieldRemoval = tasks().triggered.length;
        unwrap(
            await context.container.resolve(UpdateModelUseCase).execute(article.modelId, {
                fields: article.fields.filter(field => field.fieldId !== "slug"),
                layout: article.layout
                    .map(row => row.filter(id => id !== "slug"))
                    .filter(row => row.length)
            })
        );
        expect(triggeredGroups(triggeredBeforeFieldRemoval)).toContain(mainGroup);

        const getStatus = () => {
            return context.container
                .resolve(GetMenuBuildStatusUseCase)
                .execute({ menuId: menu.id })
                .then(unwrap);
        };
        const beforeBuild = await getStatus();
        expect(beforeBuild.codeChanges.flatMap(change => change.names)).toContain(
            "cmsEntryList:model:article"
        );

        await buildTriggeredSince(triggeredBeforeFieldRemoval);
        const afterBuild = await getStatus();
        expect(afterBuild.nodeIssues["more-node"]).toContainEqual(
            expect.objectContaining({
                code: "queryInvalid",
                reason: "fieldRemoved",
                field: "slug",
                area: "conditions"
            })
        );
        expect(afterBuild.codeChanges).toEqual([]);
    });
});
