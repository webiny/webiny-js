import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { autorun } from "mobx";
import { observable } from "mobx";
import { reaction } from "mobx";
import { runInAction } from "mobx";
import type { EditorNodeType } from "~/admin/presentation/MenuEditor/abstractions.js";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import { AddNodeDialogPresenter } from "./AddNodeDialogPresenter.js";

interface IEditorState {
    nodeTypes: EditorNodeType[];
}

interface IGroupSummary {
    label: string;
    types: string[];
}

const nodeType = (type: string, label: string, group: string | null): EditorNodeType => ({
    type,
    label,
    group,
    expands: false,
    icon: null,
    description: null,
    config: null,
    overridableSettings: []
});

const NODE_TYPES: EditorNodeType[] = [
    nodeType("cmsEntry", "CMS entry", "CMS"),
    nodeType("group", "Group", "Basic"),
    nodeType("external", "External link", "Basic"),
    nodeType("testList", "Test list", null)
];

const createPresenter = () => {
    const state = observable<IEditorState>({ nodeTypes: NODE_TYPES }, {}, { deep: false });
    const editor = {
        get vm() {
            return { nodeTypes: state.nodeTypes };
        }
    } as unknown as MenuEditorPresenter.Interface;
    return { presenter: new AddNodeDialogPresenter(editor), state };
};

const summary = (presenter: AddNodeDialogPresenter): IGroupSummary[] =>
    presenter.vm.groups.map(group => ({
        label: group.label,
        types: group.types.map(item => item.type)
    }));

describe("AddNodeDialogPresenter", () => {
    it("groups every type without a search, Basic first and the ungrouped last", () => {
        const { presenter } = createPresenter();

        expect(presenter.vm.search).toBe("");
        expect(presenter.vm.placeholder).toBe("Search 4 types");
        expect(summary(presenter)).toEqual([
            { label: "Basic", types: ["group", "external"] },
            { label: "CMS", types: ["cmsEntry"] },
            { label: "Other apps", types: ["testList"] }
        ]);
    });

    it("keeps the types whose label holds the trimmed search, any case", () => {
        const { presenter } = createPresenter();

        presenter.setSearch("  LIn ");

        expect(presenter.vm.search).toBe("  LIn ");
        expect(presenter.vm.placeholder).toBe("Search 4 types");
        expect(summary(presenter)).toEqual([{ label: "Basic", types: ["external"] }]);
    });

    it("shows no group when no label matches", () => {
        const { presenter } = createPresenter();

        presenter.setSearch("nothing");

        expect(presenter.vm.groups).toEqual([]);
    });

    it("reacts to a search typed after the first read", () => {
        const { presenter } = createPresenter();
        const seen: string[][] = [];
        const stop = reaction(
            () => presenter.vm.groups.map(group => group.label),
            labels => seen.push(labels)
        );

        presenter.setSearch("ext");
        presenter.setSearch("");
        stop();

        expect(seen).toEqual([["Basic"], ["Basic", "CMS", "Other apps"]]);
    });

    it("reacts to the editor's node types changing after the first read", () => {
        const { presenter, state } = createPresenter();
        const placeholders: string[] = [];
        const stop = autorun(() => {
            placeholders.push(presenter.vm.placeholder);
        });

        runInAction(() => {
            state.nodeTypes = NODE_TYPES.slice(1);
        });
        stop();

        expect(placeholders).toEqual(["Search 4 types", "Search 3 types"]);
        expect(summary(presenter).map(group => group.label)).toEqual(["Basic", "Other apps"]);
    });

    it("reset clears the search, observed by a reader", () => {
        const { presenter } = createPresenter();
        presenter.setSearch("group");
        const seen: string[] = [];
        const stop = reaction(
            () => presenter.vm.search,
            search => seen.push(search)
        );

        presenter.reset();
        stop();

        expect(seen).toEqual([""]);
        expect(summary(presenter)).toHaveLength(3);
    });
});
