import { describe, it, expect } from "vitest";
import { Container } from "@webiny/di";
import { FormModelFeature } from "../feature.js";
import { IdentityContextFeature } from "~/features/security/IdentityContext/feature.js";
import { FormModelFactory, type IFormModel, type IFormModelConfig } from "../abstractions.js";
import { buildLayoutTree, type ILayoutTreeNode } from "./buildLayoutTree.js";

function createForm(config: IFormModelConfig): IFormModel {
    const container = new Container();
    IdentityContextFeature.register(container);
    FormModelFeature.register(container);
    return container.resolve(FormModelFactory).create(config);
}

const labels = (nodes: ILayoutTreeNode[]): unknown[] => {
    return nodes.map(node =>
        node.children.length ? { [node.label]: labels(node.children) } : node.label
    );
};

describe("buildLayoutTree", () => {
    it("lists top-level fields in layout order", () => {
        const form = createForm({
            fields: fields => ({
                title: fields.text().label("Title"),
                slug: fields.text().label("Slug")
            })
        });

        const tree = buildLayoutTree(form.vm);

        expect(labels(tree)).toEqual(["Title", "Slug"]);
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

        const [seo] = buildLayoutTree(form.vm);

        expect(seo.kind).toBe("object");
        expect(labels(seo.children)).toEqual(["Meta title", "Meta description"]);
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

        const [regions] = buildLayoutTree(form.vm);

        expect(regions.kind).toBe("list");
        expect(labels(regions.children)).toEqual([
            { "Regions #1": ["Name"] },
            { "Regions #2": ["Name"] }
        ]);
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

        const [content] = buildLayoutTree(form.vm);

        expect(content.isTemplated).toBe(true);
        expect(content.children.map(item => item.templateId)).toEqual(["text", "hero"]);
        expect(labels(content.children)).toEqual([
            { "Text block": ["Body"] },
            { Hero: ["Heading"] }
        ]);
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

        expect(buildLayoutTree(form.vm)[0].children).toEqual([]);

        form.field("hero").setValue({ _templateId: "banner", heading: "Hi" });

        expect(labels(buildLayoutTree(form.vm))).toEqual([{ Hero: [{ Banner: ["Heading"] }] }]);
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

        const tree = buildLayoutTree(form.vm);

        expect(labels(tree)).toEqual([{ General: ["Title"] }, { SEO: ["Meta title"] }]);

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
        const [title, regions] = buildLayoutTree(form.vm);

        expect(title.hasErrors).toBe(false);
        expect(regions.hasErrors).toBe(true);
        expect(regions.children.map(item => item.hasErrors)).toEqual([false, true]);
        expect(regions.children[1].children[0]).toMatchObject({
            error: "Name is required",
            hasErrors: true
        });
    });

    it("skips hidden fields", () => {
        const form = createForm({
            fields: fields => ({
                title: fields.text().label("Title"),
                secret: fields.text().label("Secret").renderer("hidden")
            })
        });

        expect(labels(buildLayoutTree(form.vm))).toEqual(["Title"]);
    });
});
