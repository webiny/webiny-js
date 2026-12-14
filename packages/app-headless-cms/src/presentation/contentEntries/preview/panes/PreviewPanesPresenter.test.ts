import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Container } from "@webiny/di";
import { LocalStorage } from "@webiny/app/features/localStorage";
import { PreviewPanesFeature } from "./feature.js";
import type { PreviewPanesPresenter } from "./abstractions.js";

class FakePane implements PreviewPanesPresenter.Pane {
    constructor(public collapsed = false) {}
    collapse() {
        this.collapsed = true;
    }
    expand() {
        this.collapsed = false;
    }
    isCollapsed() {
        return this.collapsed;
    }
}

function setup(saved: Record<string, boolean> = {}) {
    const store = new Map<string, unknown>(Object.entries(saved));
    const localStorage = {
        get: (key: string) => store.get(key) ?? null,
        set: (key: string, value: unknown) => store.set(key, value),
        remove: (key: string) => store.delete(key),
        clear: () => store.clear(),
        keys: () => [...store.keys()]
    } as unknown as LocalStorage.Interface;
    const container = new Container();
    container.registerInstance(LocalStorage, localStorage);
    PreviewPanesFeature.register(container);
    const { presenter } = PreviewPanesFeature.resolve(container);
    return { presenter, store };
}

const FORM_KEY = "cms-entry-editor/form-panel/open";
const PREVIEW_KEY = "cms-entry-editor/preview-panel/open";

describe("PreviewPanesPresenter", () => {
    it("starts with both panes open", () => {
        const { presenter } = setup();
        expect(presenter.vm).toEqual({ formOpen: true, previewOpen: true, sliding: false });
    });

    it("applies the saved open states over the split view's own layout", () => {
        const { presenter } = setup({ [PREVIEW_KEY]: false });
        const form = new FakePane(true);
        const preview = new FakePane(false);

        presenter.attach(form, preview);

        expect(form.collapsed).toBe(false);
        expect(preview.collapsed).toBe(true);
    });

    it("opens the form when both panes were saved closed", () => {
        const { presenter, store } = setup({ [FORM_KEY]: false, [PREVIEW_KEY]: false });
        const form = new FakePane(true);
        const preview = new FakePane(true);

        presenter.attach(form, preview);

        expect(presenter.vm.formOpen).toBe(true);
        expect(form.collapsed).toBe(false);
        expect(store.get(FORM_KEY)).toBe(true);
    });

    it("opens the other pane when the one left open is collapsed", () => {
        const { presenter } = setup({ [FORM_KEY]: false });
        const form = new FakePane(true);
        const preview = new FakePane(false);
        presenter.attach(form, preview);

        presenter.collapse("preview");

        expect(preview.collapsed).toBe(true);
        expect(form.collapsed).toBe(false);
        expect(presenter.vm.sliding).toBe(true);
    });

    it("saves the open states the panes report after a resize", () => {
        const { presenter, store } = setup();
        const form = new FakePane();
        const preview = new FakePane();
        presenter.attach(form, preview);

        preview.collapse();
        presenter.syncFromPanes();

        expect(presenter.vm.previewOpen).toBe(false);
        expect(store.get(PREVIEW_KEY)).toBe(false);
    });

    it("ignores resizes until the panes are attached", () => {
        const { presenter, store } = setup();

        presenter.syncFromPanes();

        expect(store.size).toBe(0);
    });

    it("stops sliding when detached", () => {
        const { presenter } = setup();
        presenter.attach(new FakePane(), new FakePane());
        presenter.open("form");

        presenter.detach();

        expect(presenter.vm.sliding).toBe(false);
    });
});
