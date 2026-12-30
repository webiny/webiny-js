import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Container } from "@webiny/di";
import { LocalStorage } from "@webiny/app/features/localStorage";
import { EntrySidebarFeature } from "./feature.js";

const OPEN_KEY = "cms-entry-editor/sidebar/open";
const WEIGHTS_KEY = "cms-entry-editor/sidebar/weights";

function setup(saved: Record<string, unknown> = {}) {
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
    EntrySidebarFeature.register(container);
    const { presenter } = EntrySidebarFeature.resolve(container);
    presenter.define([
        { name: "aiAssistant", group: "top", defaultOpen: false },
        { name: "activity", group: "top", defaultOpen: true },
        { name: "comments", group: "bottom", defaultOpen: false }
    ]);
    return { presenter, store };
}

describe("EntrySidebarPresenter", () => {
    it("starts with each panel's default", () => {
        const { presenter } = setup();
        expect(presenter.vm.shown).toEqual(["activity"]);
        expect(presenter.isOpen("comments")).toBe(false);
    });

    it("keeps one panel of each group open, in rail order", () => {
        const { presenter } = setup();
        presenter.open("comments");
        expect(presenter.vm.shown).toEqual(["activity", "comments"]);

        presenter.open("aiAssistant");
        expect(presenter.vm.shown).toEqual(["aiAssistant", "comments"]);
        expect(presenter.isOpen("activity")).toBe(false);

        presenter.toggle("activity");
        expect(presenter.vm.shown).toEqual(["activity", "comments"]);
    });

    it("shows only the first open panel of a group from open states kept from before", () => {
        const { presenter } = setup({
            [OPEN_KEY]: { aiAssistant: true, activity: true, comments: true }
        });
        expect(presenter.vm.shown).toEqual(["aiAssistant", "comments"]);

        // The panel that looks closed opens on the first click.
        presenter.toggle("activity");
        expect(presenter.vm.shown).toEqual(["activity", "comments"]);
    });

    it("lets the other panel of a group show while the open one is hidden", () => {
        const { presenter } = setup({ [OPEN_KEY]: { aiAssistant: true, activity: true } });
        presenter.setHidden("aiAssistant", true);
        expect(presenter.vm.shown).toEqual(["activity"]);
    });

    it("remembers what the user opened and closed", () => {
        const { presenter, store } = setup();
        presenter.toggle("activity");
        presenter.toggle("comments");
        expect(store.get(OPEN_KEY)).toEqual({ activity: false, comments: true });

        const again = setup({ [OPEN_KEY]: store.get(OPEN_KEY) });
        expect(again.presenter.vm.shown).toEqual(["comments"]);
    });

    it("leaves a hidden panel out of the column, but keeps it open", () => {
        const { presenter } = setup();
        presenter.setHidden("activity", true);
        expect(presenter.vm.shown).toEqual([]);
        expect(presenter.isOpen("activity")).toBe(true);

        presenter.setHidden("activity", false);
        expect(presenter.vm.shown).toEqual(["activity"]);
    });

    it("leaves a disabled panel out of the column, keeps it open, and says why", () => {
        const { presenter } = setup();
        presenter.setDisabled("activity", "Save the entry to see its activity");
        const activity = presenter.vm.panels.find(panel => panel.name === "activity");
        expect(activity?.disabled).toBe("Save the entry to see its activity");
        expect(activity?.hidden).toBe(false);
        expect(presenter.vm.shown).toEqual([]);
        expect(presenter.isOpen("activity")).toBe(true);

        presenter.setDisabled("activity", null);
        expect(presenter.vm.shown).toEqual(["activity"]);
    });

    it("does not open a disabled panel", () => {
        const { presenter, store } = setup();
        presenter.setDisabled("comments", "Save the entry to add comments");
        presenter.open("comments");
        expect(store.get(OPEN_KEY)).toBeUndefined();

        presenter.setDisabled("comments", null);
        expect(presenter.isOpen("comments")).toBe(false);
    });

    it("lets the other panel of a group show while the open one is disabled", () => {
        const { presenter } = setup({ [OPEN_KEY]: { aiAssistant: true, activity: true } });
        presenter.setDisabled("aiAssistant", "Not yet");
        expect(presenter.vm.shown).toEqual(["activity"]);
    });

    it("reports a panel's badge", () => {
        const { presenter } = setup();
        presenter.setBadge("comments", 2);
        const comments = presenter.vm.panels.find(panel => panel.name === "comments");
        expect(comments?.badge).toBe(2);
    });

    it("saves the split, and keeps every panel a share of the height", () => {
        const { presenter, store } = setup();
        presenter.resize({ activity: 1.6, comments: 0 });
        const weights = Object.fromEntries(
            presenter.vm.panels.map(panel => [panel.name, panel.weight])
        );
        expect(weights).toEqual({ aiAssistant: 1, activity: 1.6, comments: 0.1 });
        expect(store.get(WEIGHTS_KEY)).toEqual({ activity: 1.6, comments: 0.1 });
    });

    it("ignores stored values that are not open states or weights", () => {
        const { presenter } = setup({
            [OPEN_KEY]: { activity: "yes", comments: true },
            [WEIGHTS_KEY]: { activity: -1, comments: "big" }
        });
        expect(presenter.vm.shown).toEqual(["activity", "comments"]);
        expect(presenter.vm.panels.every(panel => panel.weight === 1)).toBe(true);
    });
});
