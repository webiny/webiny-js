import { makeAutoObservable } from "mobx";
import { computed } from "mobx";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import { EditorNodeTypeGroups } from "~/admin/presentation/MenuEditor/EditorNodeTypeGroups.js";
import type { AddNodeDialogPresenter as Abstraction } from "./abstractions.js";
import type { AddNodeDialogVm } from "./abstractions.js";

/** The add node dialog's search and the server types it shows, read from the editor. */
export class AddNodeDialogPresenter implements Abstraction.Interface {
    private search = "";

    constructor(private readonly editor: MenuEditorPresenter.Interface) {
        makeAutoObservable<AddNodeDialogPresenter, "editor">(this, {
            editor: false,
            vm: computed
        });
    }

    get vm(): AddNodeDialogVm {
        const { nodeTypes } = this.editor.vm;
        const query = this.search.trim().toLowerCase();
        const matches = nodeTypes.filter(nodeType => nodeType.label.toLowerCase().includes(query));
        return {
            search: this.search,
            placeholder: `Search ${nodeTypes.length} types`,
            groups: EditorNodeTypeGroups.of(matches)
        };
    }

    setSearch(text: string): void {
        this.search = text;
    }

    reset(): void {
        this.search = "";
    }
}
