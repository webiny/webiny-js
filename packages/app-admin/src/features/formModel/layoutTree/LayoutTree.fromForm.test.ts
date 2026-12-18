import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Container } from "@webiny/di";
import { FormModelFeature } from "../feature.js";
import { IdentityContextFeature } from "~/features/security/IdentityContext/feature.js";
import { FormModelFactory } from "../abstractions.js";
import type { IFormModel } from "../abstractions.js";
import type { IFormModelConfig } from "../abstractions.js";
import { LayoutTree } from "./LayoutTree.js";
import type { ILayoutTreeNode } from "./LayoutTree.js";
import type { LayoutTreeChangeKind } from "./LayoutTree.js";

function createForm(config: IFormModelConfig): IFormModel {
    const container = new Container();
    IdentityContextFeature.register(container);
    FormModelFeature.register(container);
    const factory = container.resolve(FormModelFactory);
    return factory.create(config);
}

const labels = (nodes: ILayoutTreeNode[]): unknown[] => {
    return nodes.map(node => {
        if (!node.children.length) {
            return node.label;
        }
        return { [node.label]: labels(node.children) };
    });
};

describe("LayoutTree.fromForm", () => {
    it("lists top-level fields in layout order", () => {
        const form = createForm({
            fields: fields => ({
                title: fields.text().label("Title"),
                slug: fields.text().label("Slug")
            })
        });

        const tree = LayoutTree.fromForm(form.vm).nodes;

        const names = labels(tree);

        expect(names).toEqual(["Title", "Slug"]);
        expect(tree[1]).toMatchObject({ kind: "field", fieldType: "text", focusPath: "slug" });
    });

    it("nests object children and focuses the first child", () => {
        const form = createForm({
            fields: fields => ({
                seo: fields
                    .object()
                    .label("SEO")
                    .fields(f => ({
                        metaTitle: f.text().label("Meta title"),
                        metaDescription: f.text().label("Meta description")
                    }))
            })
        });

        const [seo] = LayoutTree.fromForm(form.vm).nodes;

        expect(seo.kind).toBe("object");
        const names = labels(seo.children);
        expect(names).toEqual(["Meta title", "Meta description"]);
        expect(seo.children[1].focusPath).toBe("seo.metaDescription");
        expect(seo.path).toBe("seo");
        expect(seo.field?.name).toBe("seo");
        expect(seo.children[1].path).toBe("seo.metaDescription");
        expect(seo.focusPath).toBe("seo.metaTitle");
    });

    it("gives each list item a node, and puts the item index in its paths", () => {
        const form = createForm({
            fields: fields => ({
                regions: fields
                    .object()
                    .label("Regions")
                    .list()
                    .fields(f => ({
                        name: f.text().label("Name")
                    }))
            })
        });
        form.setData({ regions: [{ name: "EU" }, { name: "US" }] });

        const [regions] = LayoutTree.fromForm(form.vm).nodes;

        expect(regions.kind).toBe("list");
        const names = labels(regions.children);
        expect(names).toEqual([{ "Regions #1": ["Name"] }, { "Regions #2": ["Name"] }]);
        expect(regions.children[1].focusPath).toBe("regions.1.name");
        expect(regions.children[1].children[0].focusPath).toBe("regions.1.name");
        expect(regions.children[1].path).toBe("regions.1");
        expect(regions.children[1].children[0].path).toBe("regions.1.name");
    });

    it("labels dynamic zone items with their template", () => {
        const form = createForm({
            fields: fields => ({
                content: fields
                    .object()
                    .label("Content")
                    .list()
                    .template("hero", t => {
                        t.label("Hero").fields(f => ({ heading: f.text().label("Heading") }));
                    })
                    .template("text", t => {
                        t.label("Text block").fields(f => ({ body: f.text().label("Body") }));
                    })
            })
        });
        form.setData({
            content: [
                { _templateId: "text", body: "Hi" },
                { _templateId: "hero", heading: "Hello" }
            ]
        });

        const [content] = LayoutTree.fromForm(form.vm).nodes;

        expect(content.isTemplated).toBe(true);
        expect(content.children.map(item => item.templateId)).toEqual(["text", "hero"]);
        const names = labels(content.children);
        expect(names).toEqual([{ "Text block": ["Body"] }, { Hero: ["Heading"] }]);
    });

    it("adds a level for the picked template of a single dynamic zone", () => {
        const form = createForm({
            fields: fields => ({
                hero: fields
                    .object()
                    .label("Hero")
                    .template("banner", t => {
                        t.label("Banner").fields(f => ({ heading: f.text().label("Heading") }));
                    })
            })
        });

        const [emptyHero] = LayoutTree.fromForm(form.vm).nodes;
        expect(emptyHero.children).toEqual([]);

        form.field("hero").setValue({ _templateId: "banner", heading: "Hi" });

        const filled = LayoutTree.fromForm(form.vm);
        const names = labels(filled.nodes);

        expect(names).toEqual([{ Hero: [{ Banner: ["Heading"] }] }]);
    });

    it("puts tabs in the tree and activates the tab on click", () => {
        const form = createForm({
            fields: fields => ({
                title: fields.text().label("Title"),
                metaTitle: fields.text().label("Meta title")
            }),
            layout: layout => [
                layout
                    .tabs("main")
                    .tab("general", tab => {
                        tab.label("General").layout(l => [l.row("title")]);
                    })
                    .tab("seo", tab => {
                        tab.label("SEO").layout(l => [l.row("metaTitle")]);
                    })
            ]
        });

        const tree = LayoutTree.fromForm(form.vm).nodes;

        const names = labels(tree);

        expect(names).toEqual([{ General: ["Title"] }, { SEO: ["Meta title"] }]);

        tree[1].activateTab!();
        const tabs = form.vm.layout[0];
        expect(tabs.type === "tabs" && tabs.activeTabId).toBe("seo");
    });

    it("carries validation messages and marks every ancestor", async () => {
        const form = createForm({
            fields: fields => ({
                title: fields.text().label("Title"),
                regions: fields
                    .object()
                    .label("Regions")
                    .list()
                    .fields(f => ({
                        name: f.text().label("Name").required("Name is required")
                    }))
            })
        });
        form.setData({ title: "A", regions: [{ name: "EU" }, { name: "" }] });

        await form.validate();
        const [title, regions] = LayoutTree.fromForm(form.vm).nodes;

        expect(title.hasErrors).toBe(false);
        expect(regions.hasErrors).toBe(true);
        const itemErrors = regions.children.map(item => item.hasErrors);
        expect(itemErrors).toEqual([false, true]);
        expect(regions.children[1].children[0]).toMatchObject({
            error: "Name is required",
            hasErrors: true
        });
    });

    it("marks changed nodes and every container above them", () => {
        const form = createForm({
            fields: fields => ({
                title: fields.text().label("Title"),
                regions: fields
                    .object()
                    .label("Regions")
                    .list()
                    .fields(f => ({ name: f.text().label("Name") })),
                hero: fields
                    .object()
                    .label("Hero")
                    .template("banner", t => {
                        t.label("Banner").fields(f => ({ heading: f.text().label("Heading") }));
                    })
            }),
            layout: layout => [
                layout
                    .tabs("main")
                    .tab("general", tab => {
                        tab.label("General").layout(l => [l.row("title"), l.row("regions")]);
                    })
                    .tab("hero", tab => {
                        tab.label("Hero").layout(l => [l.row("hero")]);
                    })
            ]
        });
        form.setData({
            title: "A",
            regions: [{ name: "EU" }, { name: "US" }],
            hero: { _templateId: "banner", heading: "Hi" }
        });

        const changes = new Map<string, LayoutTreeChangeKind>([
            ["regions.1.name", "changed"],
            ["hero.heading", "changed"]
        ]);
        const [general, heroTab] = LayoutTree.fromForm(form.vm, changes).nodes;
        const [title, regions] = general.children;

        expect(general.hasChanges).toBe(true);
        expect(title).toMatchObject({ change: undefined, hasChanges: false });
        expect(regions).toMatchObject({ change: undefined, hasChanges: true });
        expect(regions.children.map(item => item.hasChanges)).toEqual([false, true]);
        expect(regions.children[1].children[0]).toMatchObject({
            change: "changed",
            hasChanges: true
        });

        // The template level of a single dynamic zone has no path of its own.
        const [hero] = heroTab.children;
        const [banner] = hero.children;
        expect([heroTab.hasChanges, hero.hasChanges, banner.hasChanges]).toEqual([
            true,
            true,
            true
        ]);
        expect(banner.children[0].change).toBe("changed");
    });

    it("marks list items and lists by their own paths", () => {
        const form = createForm({
            fields: fields => ({
                regions: fields
                    .object()
                    .label("Regions")
                    .list()
                    .fields(f => ({ name: f.text().label("Name") }))
            })
        });
        form.setData({ regions: [{ name: "EU" }, { name: "US" }] });

        const changes = new Map<string, LayoutTreeChangeKind>([
            ["regions", "removed"],
            ["regions.0", "added"]
        ]);
        const [regions] = LayoutTree.fromForm(form.vm, changes).nodes;

        expect(regions.change).toBe("removed");
        expect(regions.children.map(item => item.change)).toEqual(["added", undefined]);
    });

    it("leaves the tree unmarked without changes", () => {
        const form = createForm({
            fields: fields => ({ title: fields.text().label("Title") })
        });

        const [title] = LayoutTree.fromForm(form.vm, new Map<string, LayoutTreeChangeKind>()).nodes;

        expect(title.hasChanges).toBeUndefined();
    });

    it("skips hidden fields", () => {
        const form = createForm({
            fields: fields => ({
                title: fields.text().label("Title"),
                secret: fields.text().label("Secret").renderer("hidden")
            })
        });

        const filled = LayoutTree.fromForm(form.vm);
        const names = labels(filled.nodes);

        expect(names).toEqual(["Title"]);
    });

    it("lists the children of a passthrough object in its place", () => {
        const form = createForm({
            fields: fields => ({
                title: fields.text().label("Title"),
                extensions: fields
                    .object()
                    .renderer("passthrough")
                    .fields(f => ({
                        storage: f.text().label("Storage")
                    }))
            })
        });

        const [, storage] = LayoutTree.fromForm(form.vm).nodes;

        expect(labels([storage])).toEqual(["Storage"]);
        expect(storage).toMatchObject({ kind: "field", focusPath: "extensions.storage" });
    });
});
