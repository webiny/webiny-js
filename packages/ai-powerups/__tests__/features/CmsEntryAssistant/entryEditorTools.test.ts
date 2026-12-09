// @vitest-environment jsdom
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { observable } from "mobx";
import { runInAction } from "mobx";
import { Container } from "@webiny/di";
import { AssistantClientTools } from "@webiny/app-admin";
import { AssistantClientToolsFeature } from "@webiny/app-admin";
import { AssistantPageContext } from "@webiny/app-admin";
import { AssistantPageContextFeature } from "@webiny/app-admin";
import { ToolPipelineRunner } from "@webiny/app-admin";
import { ToolRegistry } from "@webiny/app-admin";
import { FormModelFactory } from "@webiny/app-admin/features/formModel/abstractions.js";
import type { IFormModel } from "@webiny/app-admin/features/formModel/abstractions.js";
import { FormModelFeature } from "@webiny/app-admin/features/formModel/feature.js";
import { IdentityContextFeature } from "@webiny/app-admin/features/security/IdentityContext/feature.js";
import { createEntryEditorTools } from "~/admin/presentation/CmsEntryAssistant/entryEditorTools.js";
import type { EntryEditorAccess } from "~/admin/presentation/CmsEntryAssistant/entryEditorTools.js";
import { entryOutline } from "~/admin/presentation/CmsEntryAssistant/entryOutline.js";
import { EntryEditorAssistantFeature } from "~/admin/presentation/CmsEntryAssistant/feature.js";
import type { EntryEditorState } from "~/admin/presentation/CmsEntryAssistant/describeEntry.js";
import { createEntryEditorSource } from "~/admin/presentation/CmsEntryAssistant/createEntryEditorSource.js";
import type { ContentEntryFormPresenter } from "@webiny/app-headless-cms/exports/admin/cms/entry/editor.js";

/** An article: a title, rich text, an SEO object and a dynamic zone of hero and text blocks. */
const createArticleForm = (): IFormModel => {
    const container = new Container();
    IdentityContextFeature.register(container);
    FormModelFeature.register(container);
    const form = container.resolve(FormModelFactory).create({
        fields: fields => ({
            title: fields.text().label("Title").required(),
            body: fields.lexical().label("Body"),
            seo: fields
                .object()
                .label("SEO")
                .fields(f => ({ metaTitle: f.text().label("Meta title") })),
            content: fields
                .object()
                .label("Content")
                .list()
                .template("hero", t => {
                    t.label("Hero").fields(f => ({ heading: f.text().label("Heading") }));
                })
                .template("text", t => {
                    t.label("Text block").fields(f => ({ copy: f.text().label("Copy") }));
                })
        })
    });
    form.setData({
        title: "Coffee",
        content: [
            { _templateId: "hero", heading: "Welcome" },
            { _templateId: "text", copy: "Beans" }
        ]
    });
    return form;
};

const isEnvelope = (value: unknown): value is { tool: string } => {
    return typeof value === "object" && value !== null && "tool" in value;
};

/** Stands in for the envelope pipeline: an envelope becomes `{ resolved: <its tool> }`. */
const resolveEnvelopes = async (value: Record<string, unknown>) => {
    const resolved: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
        resolved[key] = isEnvelope(item) ? { resolved: item.tool } : item;
    }
    return resolved;
};

const setup = () => {
    const form = createArticleForm();
    const access: EntryEditorAccess = {
        form: () => form.vm,
        resolveValues: resolveEnvelopes,
        valueTools: () => [{ name: "textToLexical" }]
    };
    const tools = createEntryEditorTools(access);
    const run = (name: string, input: unknown) => {
        const tool = tools.find(candidate => candidate.name === name);
        if (!tool) {
            throw new Error(`No tool ${name}`);
        }
        return tool.execute(input);
    };
    return { form, run };
};

describe("entryOutline", () => {
    it("lists every field with the path the tools take, and what each list holds", () => {
        const { form } = setup();

        expect(entryOutline(form.vm).lines).toEqual([
            '- title (text, required): "Title"',
            '- body (lexical): "Body"',
            '- seo (object): "SEO"',
            '  - seo.metaTitle (text): "Meta title"',
            '- content (list of templates hero "Hero", text "Text block"; 2 items): "Content"',
            "  - content.0 (item, template hero)",
            '    - content.0.heading (text): "Heading"',
            "  - content.1 (item, template text)",
            '    - content.1.copy (text): "Copy"'
        ]);
    });
});

describe("entry editor tools", () => {
    it("sets fields by path, nested and in list items, with envelopes resolved", async () => {
        const { form, run } = setup();

        const result = await run("setEntryFieldValues", {
            values: {
                title: "Tea",
                "seo.metaTitle": "All about tea",
                "content.0.heading": "Hello",
                body: { tool: "textToLexical", params: { text: "<p>Hi</p>" } }
            }
        });

        expect(result).toEqual({
            changed: ["title", "seo.metaTitle", "content.0.heading", "body"]
        });
        expect(form.getData()).toMatchObject({
            title: "Tea",
            body: { resolved: "textToLexical" },
            seo: { metaTitle: "All about tea" },
            content: [{ heading: "Hello" }, { copy: "Beans" }]
        });
        expect(form.isDirty).toBe(true);
    });

    it("changes nothing when one path is wrong", async () => {
        const { form, run } = setup();

        await expect(
            run("setEntryFieldValues", { values: { title: "Tea", "seo.nope": "x" } })
        ).rejects.toThrow('There is no field "seo.nope" in this entry.');
        await expect(
            run("setEntryFieldValues", { values: { "content.5.heading": "x" } })
        ).rejects.toThrow('"content" has no item 5. It has 2 items.');
        expect(form.getData()).toMatchObject({ title: "Coffee" });
    });

    it("sends a whole list to the list tools", async () => {
        const { run } = setup();

        await expect(run("setEntryFieldValues", { values: { content: [] } })).rejects.toThrow(
            '"content" is a list.'
        );
    });

    it("adds a templated item with its values, and needs a known template", async () => {
        const { form, run } = setup();

        await expect(run("addEntryListItem", { path: "content" })).rejects.toThrow(
            '"content" needs a templateId, one of: hero, text.'
        );

        const result = await run("addEntryListItem", {
            path: "content",
            templateId: "hero",
            values: { heading: "Brew guide" }
        });

        expect(result).toEqual({ path: "content.2" });
        expect(form.getData().content).toEqual([
            expect.objectContaining({ _templateId: "hero", heading: "Welcome" }),
            expect.objectContaining({ _templateId: "text", copy: "Beans" }),
            expect.objectContaining({ _templateId: "hero", heading: "Brew guide" })
        ]);
    });

    it("moves and removes list items, and checks the positions first", async () => {
        const { form, run } = setup();

        await expect(run("moveEntryListItem", { path: "content", from: 0, to: 2 })).rejects.toThrow(
            '"content" has 2 items, numbered from 0.'
        );
        await expect(run("moveEntryListItem", { path: "title", from: 0, to: 1 })).rejects.toThrow(
            '"title" is not a list.'
        );

        await run("moveEntryListItem", { path: "content", from: 0, to: 1 });
        expect(form.getData().content).toEqual([
            expect.objectContaining({ copy: "Beans" }),
            expect.objectContaining({ heading: "Welcome" })
        ]);

        await run("removeEntryListItem", { path: "content", index: 0 });
        expect(form.getData().content).toEqual([expect.objectContaining({ heading: "Welcome" })]);
    });

    it("reads values as they are in the form, including unsaved changes", async () => {
        const { run } = setup();

        await run("setEntryFieldValues", { values: { title: "Tea" } });

        expect(await run("getEntryValues", { paths: ["title", "content.1.copy"] })).toEqual({
            values: { title: "Tea", "content.1.copy": "Beans" }
        });
    });
});

describe("EntryEditorAssistantConnector", () => {
    const connect = () => {
        const container = new Container();
        AssistantClientToolsFeature.register(container);
        AssistantPageContextFeature.register(container);
        container.registerInstance(ToolPipelineRunner, {
            resolve: async (value: unknown) => value
        } as unknown as ToolPipelineRunner.Interface);
        container.registerInstance(ToolRegistry, {
            getTools: () => []
        } as unknown as ToolRegistry.Interface);
        EntryEditorAssistantFeature.register(container);

        const form = createArticleForm();
        const editor = observable({ loaded: true, canSave: true });
        const state = (): EntryEditorState | null => {
            if (!editor.loaded) {
                return null;
            }
            return {
                modelId: "article",
                modelName: "Article",
                entryId: "entry-1#0001",
                title: "Coffee",
                status: "draft",
                form: form.vm
            };
        };

        const { connector } = EntryEditorAssistantFeature.resolve(container);
        connector.attach({ state, canEdit: () => editor.canSave });

        return {
            connector,
            form,
            editor,
            clientTools: container.resolve(AssistantClientTools),
            pageContext: container.resolve(AssistantPageContext)
        };
    };

    it("describes the entry and offers the tools while the user can save it", () => {
        const { clientTools, pageContext, editor } = connect();

        expect(pageContext.get()).toMatchObject({
            view: 'The Headless CMS entry editor, editing the Article entry "Coffee"',
            details: { modelId: "article", entryId: "entry-1#0001", status: "draft" }
        });
        expect(clientTools.list().map(tool => tool.name)).toContain("setEntryFieldValues");

        runInAction(() => {
            editor.canSave = false;
        });
        expect(clientTools.list()).toEqual([]);
    });

    it("keeps the outline current as the form changes", async () => {
        const { clientTools, pageContext } = connect();
        const add = clientTools.list().find(tool => tool.name === "addEntryListItem");

        await add?.execute({ path: "content", templateId: "text", values: { copy: "Milk" } });

        const fields = pageContext.get()?.details["fields"] as string[];
        expect(fields).toContain("  - content.2 (item, template text)");
    });

    it("takes the context and the tools away when the editor closes", () => {
        const { connector, clientTools, pageContext } = connect();

        connector.detach();

        expect(pageContext.get()).toBeNull();
        expect(clientTools.list()).toEqual([]);
    });
});

describe("createEntryEditorSource", () => {
    const presenterWith = (vm: Record<string, unknown>) => {
        const presenter = { vm };
        return presenter as unknown as ContentEntryFormPresenter.Interface;
    };

    it("reads the entry and its form from the CMS form presenter", () => {
        const formVm = createArticleForm().vm;
        const presenter = presenterWith({
            form: formVm,
            model: { modelId: "article", name: "Article" },
            entry: { id: "entry-1#0001", meta: { title: "Coffee" } },
            status: "draft",
            canSave: true
        });

        const source = createEntryEditorSource(presenter);

        const state = source.state();
        expect(state).toMatchObject({
            modelId: "article",
            modelName: "Article",
            entryId: "entry-1#0001",
            title: "Coffee",
            status: "draft"
        });
        expect(state?.form).toBe(formVm);
        expect(source.canEdit()).toBe(true);
    });

    it("has no entry until the form loads, and a new entry has no id", () => {
        const form = createArticleForm();
        const loading = presenterWith({ form: null, model: {}, canSave: false });
        const fresh = presenterWith({
            form: form.vm,
            model: { modelId: "article", name: "Article" },
            entry: null,
            canSave: true
        });

        expect(createEntryEditorSource(loading).state()).toBeNull();
        expect(createEntryEditorSource(fresh).state()).toMatchObject({
            entryId: null,
            title: null,
            status: null
        });
    });
});
