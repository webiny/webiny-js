import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { SettingsDraft } from "./SettingsDraft.js";
import { SegmentItemsState } from "./SegmentItemsState.js";

const SCOPE = "global";
const ENTRY = "cms.models.article.entryUrlTemplate";
const LIST = "cms.models.article.listUrlTemplate";
const OTHER = "cms.models.page.entryUrlTemplate";
const ARTICLE = "CMS:cms.models:article";
const PAGE = "CMS:cms.models:page";

describe("SegmentItemsState", () => {
    let draft: SettingsDraft;
    let state: SegmentItemsState;

    const values = (): Record<string, unknown> => draft.values(SCOPE);

    beforeEach(() => {
        draft = SettingsDraft.from({
            global: { [ENTRY]: "/a", [OTHER]: "/p" },
            languages: {}
        });
        state = SegmentItemsState.create();
    });

    it("starts closed with the all filter and no search", () => {
        expect(state.openKey).toBeNull();
        expect(state.filter).toBe("all");
        expect(state.search).toBe("");
    });

    it("opens one item and closes the other keeping its edits", () => {
        state.open(ARTICLE, [ENTRY, LIST], values());
        draft.set(SCOPE, LIST, "/l");
        state.open(PAGE, [OTHER], values());
        expect(state.openKey).toBe(PAGE);
        expect(values()[LIST]).toBe("/l");
    });

    it("closes the open item when its key opens again", () => {
        state.open(ARTICLE, [ENTRY, LIST], values());
        draft.set(SCOPE, ENTRY, "/changed");
        state.open(ARTICLE, [ENTRY, LIST], values());
        expect(state.openKey).toBeNull();
        expect(values()[ENTRY]).toBe("/changed");
    });

    it("keeps the edits on done", () => {
        state.open(ARTICLE, [ENTRY, LIST], values());
        draft.set(SCOPE, ENTRY, "/changed");
        state.done();
        expect(state.openKey).toBeNull();
        expect(values()[ENTRY]).toBe("/changed");
    });

    it("restores the owned value and removes the absent key on cancel", () => {
        state.open(ARTICLE, [ENTRY, LIST], values());
        draft.set(SCOPE, ENTRY, "/changed");
        draft.set(SCOPE, LIST, "/l");
        const restored = state.cancel(draft, SCOPE);
        expect(restored).toEqual([ENTRY, LIST]);
        expect(values()[ENTRY]).toBe("/a");
        expect(Object.hasOwn(values(), LIST)).toBe(false);
        expect(values()[OTHER]).toBe("/p");
        expect(state.openKey).toBeNull();
    });

    it("returns only the keys whose value changed on cancel", () => {
        state.open(ARTICLE, [ENTRY, LIST], values());
        draft.set(SCOPE, ENTRY, "/a");
        draft.set(SCOPE, LIST, "/l");
        expect(state.cancel(draft, SCOPE)).toEqual([LIST]);
    });

    it("restores a removed value on cancel", () => {
        state.open(ARTICLE, [ENTRY, LIST], values());
        draft.remove(SCOPE, ENTRY);
        state.cancel(draft, SCOPE);
        expect(values()[ENTRY]).toBe("/a");
    });

    it("keeps edits of the item closed earlier when cancelling the next", () => {
        state.open(ARTICLE, [ENTRY, LIST], values());
        draft.set(SCOPE, ENTRY, "/changed");
        state.open(PAGE, [OTHER], values());
        draft.set(SCOPE, OTHER, "/q");
        state.cancel(draft, SCOPE);
        expect(values()[OTHER]).toBe("/p");
        expect(values()[ENTRY]).toBe("/changed");
    });

    it("removes the values of the item's keys on use defaults", () => {
        state.open(ARTICLE, [ENTRY, LIST], values());
        state.useDefaults(draft, SCOPE, [ENTRY, LIST]);
        expect(Object.hasOwn(values(), ENTRY)).toBe(false);
        expect(values()[OTHER]).toBe("/p");
        expect(state.openKey).toBeNull();
    });

    it("closes on cancel without a draft and restores nothing", () => {
        state.open(ARTICLE, [ENTRY, LIST], values());
        expect(state.cancel(null, SCOPE)).toEqual([]);
        expect(state.openKey).toBeNull();
        expect(values()[ENTRY]).toBe("/a");
    });

    it("does nothing on use defaults without a draft", () => {
        state.open(ARTICLE, [ENTRY, LIST], values());
        expect(state.useDefaults(null, SCOPE, [ENTRY])).toBe(false);
        expect(state.openKey).toBe(ARTICLE);
        expect(values()[ENTRY]).toBe("/a");
    });

    it("does not restore anything after a reset", () => {
        state.open(ARTICLE, [ENTRY, LIST], values());
        draft.set(SCOPE, ENTRY, "/saved");
        state.reset();
        expect(state.openKey).toBeNull();
        expect(state.cancel(draft, SCOPE)).toEqual([]);
        expect(values()[ENTRY]).toBe("/saved");
    });

    it("reports the open item changed once a value differs from its snapshot", () => {
        expect(state.isChanged(draft, SCOPE)).toBe(false);
        state.open(ARTICLE, [ENTRY, LIST], values());
        expect(state.isChanged(draft, SCOPE)).toBe(false);
        draft.set(SCOPE, OTHER, "/other item");
        expect(state.isChanged(draft, SCOPE)).toBe(false);
        draft.set(SCOPE, LIST, "/l");
        expect(state.isChanged(draft, SCOPE)).toBe(true);
        draft.remove(SCOPE, LIST);
        expect(state.isChanged(draft, SCOPE)).toBe(false);
        draft.remove(SCOPE, ENTRY);
        expect(state.isChanged(draft, SCOPE)).toBe(true);
        state.cancel(draft, SCOPE);
        expect(state.isChanged(draft, SCOPE)).toBe(false);
    });

    it("reports nothing changed without a draft", () => {
        state.open(ARTICLE, [ENTRY, LIST], values());
        draft.set(SCOPE, ENTRY, "/changed");
        expect(state.isChanged(null, SCOPE)).toBe(false);
    });

    it("keeps the filter and the search on reset", () => {
        state.setFilter("own");
        state.setSearch("art");
        state.reset();
        expect(state.filter).toBe("own");
        expect(state.search).toBe("art");
    });

    it("sets the filter and the search", () => {
        state.setFilter("problems");
        state.setSearch("pa");
        expect(state.filter).toBe("problems");
        expect(state.search).toBe("pa");
    });
});
