import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Container } from "@webiny/di";
import { FormModelFeature } from "../feature.js";
import { IdentityContextFeature } from "~/features/security/IdentityContext/feature.js";
import { FormModelFactory } from "../abstractions.js";
import type { IFormModel } from "../abstractions.js";
import type { IFormModelConfig } from "../abstractions.js";
import { LayoutTreeFeature } from "./feature.js";
import { LayoutTreePresenter } from "./abstractions.js";
import type { LayoutTreeChangeKind } from "./LayoutTree.js";

function setup(config: IFormModelConfig): {
    form: IFormModel;
    presenter: LayoutTreePresenter.Interface;
} {
    const container = new Container();
    IdentityContextFeature.register(container);
    FormModelFeature.register(container);
    LayoutTreeFeature.register(container);
    const form = container.resolve(FormModelFactory).create(config);
    const presenter = LayoutTreeFeature.resolve(container).presenter;
    presenter.setForm(form.vm);
    return { form, presenter };
}

const labels = (items: LayoutTreePresenter.ItemViewModel[]): unknown[] => {
    return items.map(item => {
        if (!item.children.length) {
            return item.label;
        }
        return { [item.label]: labels(item.children) };
    });
};

const seoForm: IFormModelConfig = {
    fields: fields => ({
        title: fields.text().label("Title"),
        seo: fields
            .object()
            .label("SEO")
            .fields(f => ({
                metaTitle: f.text().label("Meta title"),
                metaDescription: f.text().label("Meta description")
            }))
    })
};

describe("LayoutTreePresenter", () => {
    it("collapses and opens a container", () => {
        const { presenter } = setup(seoForm);
        const seoId = presenter.vm.items[1].id;

        presenter.toggle(seoId);
        expect(presenter.vm.items[1]).toMatchObject({ open: false, canToggle: true, children: [] });

        presenter.toggle(seoId);
        const names = labels(presenter.vm.items);
        expect(names).toEqual(["Title", { SEO: ["Meta title", "Meta description"] }]);
    });

    it("shows changes on a collapsed container, and clears them", () => {
        const { presenter } = setup(seoForm);
        const seoId = presenter.vm.items[1].id;
        presenter.toggle(seoId);

        presenter.setChanges(new Map<string, LayoutTreeChangeKind>([["seo.metaTitle", "changed"]]));

        const [title, seo] = presenter.vm.items;
        expect(title).toMatchObject({ change: undefined, hasChanges: false });
        expect(seo).toMatchObject({ open: false, change: undefined, hasChanges: true });

        presenter.toggle(seoId);
        expect(presenter.vm.items[1].children[0]).toMatchObject({
            change: "changed",
            hasChanges: true
        });

        presenter.setChanges(null);
        expect(presenter.vm.items[1].hasChanges).toBe(false);
    });

    it("counts the changes inside a container and in the whole tree", () => {
        const { presenter } = setup(seoForm);

        presenter.setChanges(
            new Map<string, LayoutTreeChangeKind>([
                ["title", "changed"],
                ["seo.metaTitle", "changed"],
                ["seo.metaDescription", "changed"]
            ])
        );

        expect(presenter.vm.items[1]).toMatchObject({ change: undefined, changeCount: 2 });
        expect(presenter.vm).toMatchObject({ hasChanges: true, changeCount: 3 });
    });

    it("shows only the changed fields and the containers above them", () => {
        const { presenter } = setup(seoForm);
        presenter.setChanges(new Map<string, LayoutTreeChangeKind>([["seo.metaTitle", "changed"]]));

        presenter.setChangedOnly(true);
        expect(labels(presenter.vm.items)).toEqual([{ SEO: ["Meta title"] }]);

        presenter.setChanges(null);
        expect(presenter.vm.changedOnly).toBe(false);
        expect(labels(presenter.vm.items)).toEqual([
            "Title",
            { SEO: ["Meta title", "Meta description"] }
        ]);
    });

    it("keeps the changes when the tree is disposed and shown again", () => {
        const { form, presenter } = setup(seoForm);
        presenter.setChanges(new Map<string, LayoutTreeChangeKind>([["title", "changed"]]));

        presenter.dispose();
        presenter.setForm(form.vm);

        expect(presenter.vm.items[0]).toMatchObject({ change: "changed", hasChanges: true });
    });

    it("filters by the query, opens every container and marks the match", () => {
        const { presenter } = setup(seoForm);
        presenter.toggle(presenter.vm.items[1].id);

        presenter.setQuery("  DESC ");

        const [seo] = presenter.vm.items;
        const names = labels(presenter.vm.items);
        expect(names).toEqual([{ SEO: ["Meta description"] }]);
        expect(seo).toMatchObject({ open: true, canToggle: false, match: null });
        expect(seo.children[0].match).toEqual({ start: 5, end: 9 });
        expect(presenter.vm.emptyMessage).toBeNull();
    });

    it("says so when no field matches", () => {
        const { presenter } = setup(seoForm);

        presenter.setQuery("nothing");

        expect(presenter.vm.items).toEqual([]);
        expect(presenter.vm.emptyMessage).toBe('No fields match "nothing".');
    });

    it("selects a node, opens its tab and asks the form to focus the field", () => {
        const { form, presenter } = setup({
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
        const metaTitle = presenter.vm.items[1].children[0];

        presenter.select(metaTitle.id);

        expect(presenter.vm.items[1].children[0].selected).toBe(true);
        const tabs = form.vm.layout[0];
        if (tabs.type !== "tabs") {
            throw new Error("Expected the tabs node.");
        }
        expect(tabs.activeTabId).toBe("seo");
        const row = tabs.tabs[1].layout[0];
        if (row.type !== "row") {
            throw new Error("Expected the row node.");
        }
        expect(row.fields[0].focusRequested).toBe(true);
    });

    it("keeps what is collapsed and selected when the form changes shape", () => {
        const { form, presenter } = setup({
            fields: fields => ({
                regions: fields
                    .object()
                    .label("Regions")
                    .list()
                    .fields(f => ({ name: f.text().label("Name") }))
            })
        });
        form.setData({ regions: [{ name: "EU" }] });
        presenter.setForm(form.vm);
        presenter.toggle(presenter.vm.items[0].id);

        form.setData({ regions: [{ name: "EU" }, { name: "US" }] });
        presenter.setForm(form.vm);

        expect(presenter.vm.items[0].open).toBe(false);
    });

    it("forgets everything on dispose", () => {
        const { form, presenter } = setup(seoForm);
        presenter.setQuery("title");
        presenter.toggle(presenter.vm.items[0].id);

        presenter.dispose();
        presenter.setForm(form.vm);

        expect(presenter.vm.query).toBe("");
        const names = labels(presenter.vm.items);
        expect(names).toEqual(["Title", { SEO: ["Meta title", "Meta description"] }]);
    });
});
