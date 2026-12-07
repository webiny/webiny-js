import {
    makeAutoObservable,
    compareStructural,
    computed,
    observableRef,
    reaction,
    runInAction
} from "mobx";
import type { IReactionDisposer } from "mobx";
import type { Result } from "@webiny/feature/admin";
import { LocalStorage } from "@webiny/app/features/localStorage/abstractions.js";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { LanguageDto } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { NodeTypeConfig } from "~/admin/config/types.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";
import type {
    MenuEditToken,
    MenuGroupData,
    MenuRecordData,
    MenuRevisionData,
    MenuWriteResult
} from "~/admin/domain/MenuDetails.js";
import type { NavigationMenuStaleErrorData } from "~/admin/domain/errors.js";
import { canHaveChildren, canMoveTo } from "~/admin/domain/menuTree/canMoveTo.js";
import type {
    EditorNode,
    NodeKindResolver,
    NodePosition
} from "~/admin/domain/menuTree/EditorNode.js";
import {
    indentPosition,
    isSamePosition,
    moveDownPosition,
    moveUpPosition,
    outdentPosition
} from "~/admin/domain/menuTree/movePositions.js";
import type { UnsavedEdit } from "~/admin/domain/menuTree/describeUnsavedEdits.js";
import {
    describeUnsavedEdits,
    unsavedEditsAsText
} from "~/admin/domain/menuTree/describeUnsavedEdits.js";
import { splitTombstones } from "~/admin/domain/menuTree/splitTombstones.js";
import type { EditorNodePatch } from "~/admin/domain/menuTree/treeEdits.js";
import {
    insertNode,
    moveNode,
    removeNode,
    updateNode as updateTreeNode
} from "~/admin/domain/menuTree/treeEdits.js";
import {
    countDescendants,
    countListNodes,
    depthOf,
    findNode,
    nodePath,
    visibleOrder
} from "~/admin/domain/menuTree/treeQueries.js";
import type { NodeFieldsData } from "~/admin/domain/NodeFieldDefinition.js";
import type { NodeTypeInfo } from "~/admin/domain/NodeTypeInfo.js";
import { GetMenuUseCase } from "~/admin/features/GetMenu/abstractions.js";
import { GetMenuBuildStatusUseCase } from "~/admin/features/GetMenuBuildStatus/abstractions.js";
import { GetMenuCopiesUseCase } from "~/admin/features/GetMenuCopies/abstractions.js";
import { ListNodeFieldsUseCase } from "~/admin/features/ListNodeFields/abstractions.js";
import { ListNodeTypesUseCase } from "~/admin/features/ListNodeTypes/abstractions.js";
import { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
import { DeleteMenuRevisionUseCase } from "~/admin/features/DeleteMenuRevision/abstractions.js";
import { PublishMenuUseCase } from "~/admin/features/PublishMenu/abstractions.js";
import { UnpublishMenuUseCase } from "~/admin/features/UnpublishMenu/abstractions.js";
import { UpdateMenuUseCase } from "~/admin/features/UpdateMenu/abstractions.js";
import { generateNodeId, MAX_LIST_NODES, MAX_NODE_DEPTH } from "~/shared/menuTree.js";
import { MenuEditorPresenter as Abstraction } from "./abstractions.js";
import { BuildStatusPresenter } from "./BuildStatus/abstractions.js";
import { RevisionsPresenter } from "./Revisions/abstractions.js";
import { GeneratedRowsPresenter } from "./GeneratedRows/abstractions.js";
import type { GeneratedRowsRefreshInput } from "./GeneratedRows/abstractions.js";
import { NodeFormPresenter } from "./NodeForm/abstractions.js";
import type {
    EditorDialog,
    EditorNodeType,
    EditorReadOnlyReason,
    EditorStatus,
    IMenuEditorPresenter,
    LanguageSwitchOption,
    MenuEditorLoadInput,
    MenuEditorVm,
    MoveDirection,
    RevisionDeleteOutcome,
    SiblingDirection,
    StaleCause,
    ViewedRevision
} from "./abstractions.js";
import type { EditorNotifier } from "./EditorNotifier.js";
import { createNodeKinds } from "./editorNodeKinds.js";
import { editorStatus, revisionStatus } from "./editorStatus.js";
import type { NodeValidationIssues } from "./mapValidationIssues.js";
import { mapValidationIssues } from "./mapValidationIssues.js";
import type { ModeSwitchAction } from "./modeSwitchText.js";
import {
    modeSwitchText,
    switchesToDraft,
    SYNC_MODE_DRAFT_TITLE,
    syncModeDraftMessage
} from "./modeSwitchText.js";
import { moveInCopyStorageKey } from "./moveInCopyStorageKey.js";
import { searchNodes } from "./searchNodes.js";
import { staleSaveText } from "./staleSaveText.js";
import { adoptsWriteMenu } from "./writeAdoption.js";

/** What a save, publish, rollback or unpublish can fail with. */
type MenuWriteError =
    | UpdateMenuUseCase.Error
    | PublishMenuUseCase.Error
    | UnpublishMenuUseCase.Error;

const ANY_LANGUAGE_LABEL = "Any language";
// Placeholders (Decisions 10, 19, 20).
const SEARCH_MOVE_REASON = "Clear the search to move nodes.";
const LIST_CHILDREN_REASON = "List nodes get their children from their list.";
const UNKNOWN_TYPE_REASON = "Unknown types can't be edited.";
const DEPTH_REASON = `The menu is ${MAX_NODE_DEPTH} levels deep here.`;
const TOP_LEVEL_TEXT = "Top level";
const PATH_SEPARATOR = " › ";
const DONT_ASK_AGAIN = "1";
const EMPTY_NODE_FIELDS: NodeFieldsData = { fields: [], layout: [] };
const STALE_CAUSES: StaleCause[] = ["sync", "editor", "publish"];
// Decision 6; the texts other than the permission one are placeholders.
const PUBLISH_PERMISSION_REASON = "You are not allowed to publish menus.";
const PUBLISH_BUILDING_REASON = "A build is running. Publish when it finishes.";
const PUBLISH_REVISION_REASON = "Open the latest revision to publish.";
const PUBLISH_DUPLICATING_REASON =
    "This menu is being duplicated. You can edit it when duplication finishes.";
const PUBLISH_SAVING_REASON = "Wait for the save to finish.";
const NOTHING_TO_PUBLISH_REASON = "Nothing to publish: the latest revision is live.";
// Placeholders (Decisions 7, 9).
const SAVED_TEXT = "Menu saved.";
const PUBLISHED_TEXT = "Menu published.";
const FIX_ERRORS_TEXT = "Fix the errors before saving.";
const EDITS_COPIED_TEXT = "Edits copied.";
const EDITS_NOT_COPIED_TEXT = "Couldn't copy your edits.";
// Placeholders (Decision 23).
const typeChildrenRefusal = (typeLabel: string, children: number): string =>
    `${typeLabel} nodes can't have children. Move or delete the ${children} nodes under it first.`;
// Decision 20.
const listLimitRefusal = (listNodeCount: number): string =>
    `Unavailable: this menu has ${listNodeCount} of ${MAX_LIST_NODES} list nodes. Remove one to add another.`;
const changeTypeTitle = (typeLabel: string): string => `Change to ${typeLabel}?`;
const changeTypeBody = (oldTypeLabel: string): string =>
    `Its ${oldTypeLabel} settings are cleared.`;

class MenuEditorPresenterImpl implements IMenuEditorPresenter {
    notifier: EditorNotifier | null = null;
    private configs: NodeTypeConfig[] = [];
    /** The route params of the last `load`; a delete of the latest revision loads them again. */
    private lastLoadInput: MenuEditorLoadInput | null = null;
    /** Each `load` takes the next number; a result of an older number is dropped. */
    private loadSequence = 0;
    private loading = false;
    private loadError: string | null = null;
    private saving = false;
    private menu: MenuRevisionData | null = null;
    private group: MenuGroupData | null = null;
    private record: MenuRecordData | null = null;
    private token: MenuEditToken | null = null;
    private viewingRevision: ViewedRevision | null = null;
    private serverNodeTypes: NodeTypeInfo[] = [];
    private nodeFields: NodeFieldsData = EMPTY_NODE_FIELDS;
    private copies: MenuCopiesData | null = null;
    /** The first build status read; the build status presenter starts with it. */
    private buildStatus: MenuBuildStatus | null = null;
    private languages: LanguageDto[] | null = null;
    private tree: EditorNode[] = [];
    private loadedTree: EditorNode[] = [];
    /** Excluded nodes of the loaded tree, kept apart for 7e (Decision 3). */
    private tombstones: EditorNode[] = [];
    private selectedId: string | null = null;
    private expandedIds: string[] = [];
    private search = "";
    private dialog: EditorDialog | null = null;
    /** Validation issues by node id; editing a node clears its entry (Decision 9). */
    private nodeIssues: Record<string, NodeValidationIssues> = {};
    private generalIssues: string[] = [];
    /** Watches the build end for the quiet reload (Decision 5); one per load. */
    private buildEndReaction: IReactionDisposer | null = null;

    constructor(
        private readonly getMenu: GetMenuUseCase.Interface,
        private readonly listNodeTypes: ListNodeTypesUseCase.Interface,
        private readonly listNodeFields: ListNodeFieldsUseCase.Interface,
        private readonly getMenuCopies: GetMenuCopiesUseCase.Interface,
        private readonly getMenuBuildStatus: GetMenuBuildStatusUseCase.Interface,
        private readonly updateMenu: UpdateMenuUseCase.Interface,
        private readonly publishMenu: PublishMenuUseCase.Interface,
        private readonly unpublishMenu: UnpublishMenuUseCase.Interface,
        private readonly deleteMenuRevision: DeleteMenuRevisionUseCase.Interface,
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly localStorage: LocalStorage.Interface,
        public readonly build: BuildStatusPresenter.Interface,
        public readonly revisions: RevisionsPresenter.Interface,
        public readonly generated: GeneratedRowsPresenter.Interface,
        public readonly nodeForm: NodeFormPresenter.Interface,
        private readonly listLanguages: ListLanguagesUseCase.Interface | undefined
    ) {
        makeAutoObservable<
            MenuEditorPresenterImpl,
            | "configs"
            | "lastLoadInput"
            | "loadSequence"
            | "menu"
            | "group"
            | "record"
            | "token"
            | "viewingRevision"
            | "serverNodeTypes"
            | "nodeFields"
            | "copies"
            | "buildStatus"
            | "languages"
            | "tree"
            | "loadedTree"
            | "tombstones"
            | "expandedIds"
            | "dialog"
            | "nodeIssues"
            | "generalIssues"
            | "buildEndReaction"
            | "getMenu"
            | "listNodeTypes"
            | "listNodeFields"
            | "getMenuCopies"
            | "getMenuBuildStatus"
            | "updateMenu"
            | "publishMenu"
            | "unpublishMenu"
            | "deleteMenuRevision"
            | "permissions"
            | "localStorage"
            | "listLanguages"
        >(this, {
            vm: computed,
            notifier: false,
            configs: observableRef,
            lastLoadInput: false,
            loadSequence: false,
            menu: observableRef,
            group: observableRef,
            record: observableRef,
            token: observableRef,
            viewingRevision: observableRef,
            serverNodeTypes: observableRef,
            nodeFields: observableRef,
            copies: observableRef,
            buildStatus: observableRef,
            languages: observableRef,
            tree: observableRef,
            loadedTree: observableRef,
            tombstones: observableRef,
            expandedIds: observableRef,
            dialog: observableRef,
            nodeIssues: observableRef,
            generalIssues: observableRef,
            buildEndReaction: false,
            build: false,
            revisions: false,
            generated: false,
            nodeForm: false,
            getMenu: false,
            listNodeTypes: false,
            listNodeFields: false,
            getMenuCopies: false,
            getMenuBuildStatus: false,
            updateMenu: false,
            publishMenu: false,
            unpublishMenu: false,
            deleteMenuRevision: false,
            permissions: false,
            localStorage: false,
            listLanguages: false
        });
        build.attach(this);
        revisions.attach(this);
        nodeForm.attach(this);
    }

    get vm(): MenuEditorVm {
        const menu = this.menu;
        const record = this.record;
        const token = this.token;
        const readOnlyReason = this.readOnlyReason();
        const isCopy = record !== null && record.source !== null;
        const listNodeCount = countListNodes(this.tree, this.kinds());
        return {
            loading: this.loading,
            loadError: this.loadError,
            menuId: this.lastLoadInput?.menuId ?? "",
            title: menu?.title ?? "",
            language: menu?.language ?? null,
            languageLabel: menu ? this.languageLabel(menu.language) : "",
            status: this.status(),
            latestRevisionId: token?.latestRevisionId ?? null,
            publishedRevisionId: token?.publishedRevisionId ?? null,
            isCopy,
            sourceLanguageLabel: isCopy ? this.languageLabel(this.rootLanguage()) : null,
            syncMode: record?.syncMode ?? null,
            readOnly: readOnlyReason !== null,
            readOnlyReason,
            viewingRevision: this.viewingRevision,
            dirty: this.isDirty(),
            saving: this.saving,
            building: this.build.vm.building,
            duplicating: this.group?.duplicating ?? false,
            tree: this.tree,
            selectedId: this.selectedId,
            expandedIds: this.expandedIds,
            nodeTypes: this.nodeTypes(),
            nodeFields: this.nodeFields,
            languageOptions: this.languageOptions(),
            search: this.search,
            filterIds: this.filterIds(),
            moveDisabledReason: this.searchActive() ? SEARCH_MOVE_REASON : null,
            dialog: this.dialog,
            publishDisabledReason: this.publishDisabledReason(),
            nodeIssues: this.nodeIssues,
            generalIssues: this.generalIssues,
            listNodeCount,
            listLimitReached: listNodeCount >= MAX_LIST_NODES,
            canEdit: this.permissions.canEdit("menu"),
            canPublish: this.permissions.canPublish("menu"),
            canUnpublish: this.permissions.canUnpublish("menu"),
            canDelete: this.permissions.canDelete("menu")
        };
    }

    setNotifier(notifier: EditorNotifier): void {
        this.notifier = notifier;
    }

    setNodeTypeConfigs(configs: NodeTypeConfig[]): void {
        this.configs = configs;
    }

    async load(input: MenuEditorLoadInput): Promise<void> {
        this.loadSequence += 1;
        const sequence = this.loadSequence;
        this.reset(input);

        const languages = this.listLanguages ? this.listLanguages.execute() : Promise.resolve(null);

        const [
            detailsResult,
            nodeTypesResult,
            nodeFieldsResult,
            copiesResult,
            buildStatusResult,
            languagesResult
        ] = await Promise.all([
            this.getMenu.execute(input.menuId, input.revision ?? "latest"),
            this.listNodeTypes.execute(),
            this.listNodeFields.execute(),
            this.getMenuCopies.execute(input.menuId),
            this.getMenuBuildStatus.execute(input.menuId),
            languages
        ]);
        if (sequence !== this.loadSequence) {
            return;
        }
        if (detailsResult.isFail()) {
            this.failLoad(detailsResult.error.message);
            return;
        }
        if (nodeTypesResult.isFail()) {
            this.failLoad(nodeTypesResult.error.message);
            return;
        }
        if (nodeFieldsResult.isFail()) {
            this.failLoad(nodeFieldsResult.error.message);
            return;
        }
        if (copiesResult.isFail()) {
            this.failLoad(copiesResult.error.message);
            return;
        }
        if (buildStatusResult.isFail()) {
            this.failLoad(buildStatusResult.error.message);
            return;
        }
        const details = detailsResult.value;
        const nodeTypes = nodeTypesResult.value;
        const nodeFields = nodeFieldsResult.value;
        const copies = copiesResult.value;
        const buildStatus = buildStatusResult.value;
        // A failed language read leaves the editor without names: the codes are the labels.
        const languageList = languagesResult?.isOk() ? languagesResult.value : null;
        runInAction(() => {
            const { tree, tombstones } = splitTombstones(details.menu.tree);
            const isRevisionView =
                input.revision !== null && input.revision !== details.token.latestRevisionId;

            this.menu = details.menu;
            this.group = details.group;
            this.record = details.record;
            this.token = details.token;
            this.viewingRevision = isRevisionView
                ? {
                      id: details.menu.id,
                      version: details.menu.version,
                      status: details.menu.status
                  }
                : null;
            this.serverNodeTypes = nodeTypes;
            this.nodeFields = nodeFields;
            this.copies = copies;
            this.buildStatus = buildStatus;
            this.languages = languageList;
            this.tree = tree;
            this.loadedTree = tree;
            this.tombstones = tombstones;
            this.selectedId = tree[0]?.id ?? null;
            this.loading = false;
            this.build.start({
                menuId: input.menuId,
                groupId: details.group.groupId,
                status: buildStatus,
                languageLabel: code => this.languageLabel(code),
                canEdit: this.permissions.canEdit("menu"),
                hasPublished: details.token.publishedRevisionId !== null,
                latest: !isRevisionView
            });
        });
        void this.generated.refresh(this.generatedRowsInput());
        this.buildEndReaction = reaction(
            () => this.build.vm.building,
            (building, wasBuilding) => {
                if (wasBuilding && !building) {
                    void this.quietReload();
                }
            }
        );
    }

    select(nodeId: string | null): void {
        this.selectedId = nodeId;
        if (nodeId === null) {
            return;
        }
        const ancestorIds = nodePath(this.tree, nodeId).map(ancestor => ancestor.id);
        const missing = ancestorIds.filter(id => !this.expandedIds.includes(id));
        if (missing.length > 0) {
            this.expandedIds = [...this.expandedIds, ...missing];
        }
    }

    setExpandedIds(ids: string[]): void {
        this.expandedIds = ids;
    }

    openAddNode(parentId: string | null): void {
        if (this.editingBlocked()) {
            return;
        }
        if (parentId === null) {
            this.dialog = { kind: "addNode", parentId, positionText: TOP_LEVEL_TEXT };
            return;
        }
        const parent = findNode(this.tree, parentId);
        if (!parent || this.addChildDisabledReason(parentId) !== null) {
            return;
        }
        const path = [...nodePath(this.tree, parentId), parent].map(item => this.nodeTitle(item));
        this.dialog = {
            kind: "addNode",
            parentId,
            positionText: `Child of ${path.join(PATH_SEPARATOR)}`
        };
    }

    addNode(type: string, parentId: string | null): void {
        if (this.editingBlocked()) {
            return;
        }
        const nodeType = this.nodeTypes().find(item => item.type === type);
        if (!nodeType) {
            return;
        }
        if (nodeType.expands && countListNodes(this.tree, this.kinds()) >= MAX_LIST_NODES) {
            return;
        }
        if (parentId !== null) {
            if (!findNode(this.tree, parentId) || this.addChildDisabledReason(parentId) !== null) {
                return;
            }
        }
        const node: EditorNode = {
            id: generateNodeId(),
            type,
            title: "",
            data: nodeType.config?.defaultData?.() ?? {},
            extensions: {},
            children: []
        };
        this.tree = insertNode(this.tree, node, parentId);
        if (this.dialog?.kind === "addNode") {
            this.dialog = null;
        }
        // The new node has no title yet, so a search would hide it.
        this.search = "";
        this.select(node.id);
    }

    deleteNode(id: string): void {
        if (this.editingBlocked()) {
            return;
        }
        const node = findNode(this.tree, id);
        if (!node) {
            return;
        }
        if (node.children.length > 0) {
            this.dialog = {
                kind: "deleteNode",
                nodeId: id,
                title: this.nodeTitle(node),
                descendants: countDescendants(node)
            };
            return;
        }
        this.removeFromTree(id);
    }

    confirmDeleteNode(): void {
        const dialog = this.dialog;
        if (dialog?.kind !== "deleteNode") {
            return;
        }
        this.dialog = null;
        if (this.editingBlocked()) {
            return;
        }
        this.removeFromTree(dialog.nodeId);
    }

    changeNodeType(id: string, type: string): string | null {
        if (this.editingBlocked()) {
            return null;
        }
        const node = findNode(this.tree, id);
        const nodeType = this.nodeTypes().find(item => item.type === type);
        if (!node || !nodeType || node.type === type) {
            return null;
        }
        const refusal = this.typeChangeRefusal(node, nodeType);
        if (refusal !== null) {
            return refusal;
        }
        const oldConfig = this.configs.find(item => item.type === node.type) ?? null;
        const oldDefaultData = oldConfig?.defaultData?.() ?? {};
        const loses =
            !compareStructural(node.data, oldDefaultData) ||
            node.overrides !== undefined ||
            node.expandPlacement !== undefined;
        if (loses) {
            this.dialog = {
                kind: "changeType",
                nodeId: id,
                type,
                title: changeTypeTitle(nodeType.label),
                body: changeTypeBody(this.typeLabel(node.type))
            };
            return null;
        }
        this.applyTypeChange(id, nodeType);
        return null;
    }

    confirmTypeChange(): void {
        const dialog = this.dialog;
        if (dialog?.kind !== "changeType") {
            return;
        }
        this.dialog = null;
        if (this.editingBlocked()) {
            return;
        }
        const node = findNode(this.tree, dialog.nodeId);
        const nodeType = this.nodeTypes().find(item => item.type === dialog.type);
        if (!node || !nodeType || this.typeChangeRefusal(node, nodeType) !== null) {
            return;
        }
        this.applyTypeChange(node.id, nodeType);
    }

    cancelDialog(): void {
        this.dialog = null;
    }

    moveNodeTo(id: string, to: NodePosition): boolean {
        if (this.editingBlocked() || this.searchActive()) {
            return false;
        }
        const node = findNode(this.tree, id);
        if (!node || !this.canApplyMove(id, to)) {
            return false;
        }
        const isCopy = this.record !== null && this.record.source !== null;
        const menuId = this.lastLoadInput?.menuId ?? "";
        if (
            isCopy &&
            node.sourceNodeId &&
            this.localStorage.get(moveInCopyStorageKey(menuId)) !== DONT_ASK_AGAIN
        ) {
            this.dialog = {
                kind: "moveInCopy",
                nodeId: id,
                to,
                title: this.nodeTitle(node),
                sourceLanguageLabel: this.languageLabel(this.rootLanguage())
            };
            return false;
        }
        this.applyMove(id, to);
        return true;
    }

    moveSelected(direction: MoveDirection): boolean {
        const id = this.selectedId;
        if (id === null || this.editingBlocked() || this.searchActive()) {
            return false;
        }
        const to = this.movePosition(id, direction);
        if (!to) {
            return false;
        }
        const dialogBefore = this.dialog;
        if (this.moveNodeTo(id, to)) {
            return true;
        }
        // Waiting for the move-in-copy dialog counts as acting.
        return this.dialog !== dialogBefore && this.dialog?.kind === "moveInCopy";
    }

    selectSibling(direction: SiblingDirection): boolean {
        const filterIds = this.filterIds();
        const order = visibleOrder(
            this.tree,
            new Set(this.expandedIds),
            filterIds ? new Set(filterIds) : null
        );
        if (order.length === 0) {
            return false;
        }
        const index = this.selectedId === null ? -1 : order.indexOf(this.selectedId);
        if (index === -1) {
            this.select(direction === "next" ? order[0] : order[order.length - 1]);
            return true;
        }
        const next = direction === "next" ? index + 1 : index - 1;
        if (next < 0 || next >= order.length) {
            return false;
        }
        this.select(order[next]);
        return true;
    }

    setSearch(text: string): void {
        this.search = text;
        const filterIds = searchNodes(this.tree, text, type => this.typeLabel(type));
        if (!filterIds) {
            return;
        }
        // In the filter, a node with a child in the filter is an ancestor of a match.
        const filtered = new Set(filterIds);
        const ancestorIds = filterIds.filter(id =>
            (findNode(this.tree, id)?.children ?? []).some(child => filtered.has(child.id))
        );
        const missing = ancestorIds.filter(id => !this.expandedIds.includes(id));
        if (missing.length > 0) {
            this.expandedIds = [...this.expandedIds, ...missing];
        }
    }

    updateNode(id: string, patch: EditorNodePatch): void {
        if (this.editingBlocked()) {
            return;
        }
        this.tree = updateTreeNode(this.tree, id, patch);
        if (Object.hasOwn(this.nodeIssues, id)) {
            const nodeIssues = { ...this.nodeIssues };
            delete nodeIssues[id];
            this.nodeIssues = nodeIssues;
        }
    }

    confirmMoveInCopy(dontAskAgain: boolean): void {
        const dialog = this.dialog;
        if (dialog?.kind !== "moveInCopy") {
            return;
        }
        this.dialog = null;
        if (dontAskAgain) {
            const menuId = this.lastLoadInput?.menuId ?? "";
            this.localStorage.set(moveInCopyStorageKey(menuId), DONT_ASK_AGAIN);
        }
        if (this.editingBlocked() || this.searchActive()) {
            return;
        }
        if (this.canApplyMove(dialog.nodeId, dialog.to)) {
            this.applyMove(dialog.nodeId, dialog.to);
        }
    }

    addChildDisabledReason(id: string): string | null {
        const node = findNode(this.tree, id);
        if (!node) {
            return null;
        }
        const kinds = this.kinds();
        if (!kinds.isKnown(node.type)) {
            return UNKNOWN_TYPE_REASON;
        }
        if (!canHaveChildren(node, kinds)) {
            return LIST_CHILDREN_REASON;
        }
        if (depthOf(this.tree, id) >= MAX_NODE_DEPTH) {
            return DEPTH_REASON;
        }
        return null;
    }

    async save(): Promise<boolean> {
        if (this.editingBlocked()) {
            return false;
        }
        const token = this.token;
        const menuId = this.lastLoadInput?.menuId;
        if (!token || !menuId) {
            return false;
        }
        if (!this.isDirty()) {
            return true;
        }
        const sequence = this.loadSequence;
        this.saving = true;
        const result = await this.updateMenu.execute({ menuId, token, tree: this.tree });
        if (sequence !== this.loadSequence) {
            return false;
        }
        if (result.isFail()) {
            const error = result.error;
            runInAction(() => {
                this.saving = false;
                this.showWriteError(error);
            });
            return false;
        }
        const saved = result.value;
        runInAction(() => {
            this.saving = false;
            this.adoptSave(saved);
            this.nodeIssues = {};
            this.generalIssues = [];
        });
        void this.build.refresh();
        void this.generated.refresh(this.generatedRowsInput());
        this.notifier?.success(SAVED_TEXT);
        return true;
    }

    async publish(): Promise<void> {
        if (this.publishDisabledReason() !== null) {
            return;
        }
        if (this.isDirty() && !(await this.save())) {
            return;
        }
        const token = this.token;
        if (!token || this.saving) {
            return;
        }
        const sequence = this.loadSequence;
        // After the save's `await`, so outside the action (MobX strict mode).
        runInAction(() => {
            this.saving = true;
            // Publishing starts the group build; its message reads the status back. Marked before
            // the request: the message can come back before the response, and a mark made after
            // it would drop that read.
            this.build.markBuilding();
        });
        const result = await this.publishMenu.execute(token.latestRevisionId, token);
        if (sequence !== this.loadSequence) {
            return;
        }
        if (result.isFail()) {
            const error = result.error;
            runInAction(() => {
                this.saving = false;
                this.showWriteError(error);
            });
            // No build started: a read takes the mark back.
            void this.build.refresh();
            return;
        }
        const published = result.value;
        runInAction(() => {
            this.saving = false;
            this.adoptPublish(published);
        });
        void this.revisions.reload();
        this.notifier?.success(PUBLISHED_TEXT);
    }

    async publishRevision(revisionId: string, version: number): Promise<void> {
        const token = this.token;
        if (!token) {
            return;
        }
        if (revisionId === token.latestRevisionId) {
            await this.publish();
            return;
        }
        const row = this.revisions.vm.rows.find(item => item.id === revisionId);
        if (!row || !row.publishVisible || row.publishDisabledReason !== null || this.saving) {
            return;
        }
        if (this.switchesToDraft()) {
            this.openModeSwitch("rollback", revisionId, version);
            return;
        }
        await this.writeRevision("rollback", version, () =>
            this.publishMenu.execute(revisionId, token)
        );
    }

    async unpublish(): Promise<void> {
        if (!this.canUnpublish()) {
            return;
        }
        if (this.switchesToDraft()) {
            this.openModeSwitch("unpublish", null, null);
            return;
        }
        await this.runUnpublish();
    }

    async confirmModeSwitch(): Promise<void> {
        const dialog = this.dialog;
        if (dialog?.kind !== "modeSwitch") {
            return;
        }
        this.dialog = null;
        if (dialog.action === "unpublish") {
            if (this.canUnpublish()) {
                await this.runUnpublish();
            }
            return;
        }
        const token = this.token;
        const revisionId = dialog.revisionId;
        if (!token || revisionId === null || this.saving || this.group?.duplicating) {
            return;
        }
        await this.writeRevision("rollback", dialog.version, () =>
            this.publishMenu.execute(revisionId, token)
        );
    }

    async deleteRevision(revisionId: string): Promise<RevisionDeleteOutcome> {
        const input = this.lastLoadInput;
        const row = this.revisions.vm.rows.find(item => item.id === revisionId);
        if (!input || !row || row.deleteDisabledReason !== null || this.saving) {
            return "failed";
        }
        const sequence = this.loadSequence;
        const wasLatest = row.isLatest;
        const wasViewed = this.viewingRevision?.id === revisionId;
        const drawerOpen = this.revisions.vm.open;
        this.saving = true;
        this.revisions.setError(null);
        const result = await this.deleteMenuRevision.execute(revisionId);
        if (result.isFail()) {
            if (sequence !== this.loadSequence) {
                return "failed";
            }
            runInAction(() => {
                this.saving = false;
            });
            await this.revisions.reload();
            // A delete sends no token, so it is never stale (Decision 11).
            this.revisions.setError(result.error.message);
            void this.build.refresh();
            return "failed";
        }
        if (sequence !== this.loadSequence) {
            return "deleted";
        }
        runInAction(() => {
            this.saving = false;
        });
        if (!wasViewed && wasLatest) {
            // The load reads the build status again and resets the drawer, so it opens again.
            await this.load(input);
            if (drawerOpen && sequence + 1 === this.loadSequence) {
                await this.revisions.show();
            }
            return "deleted";
        }
        void this.build.refresh();
        void this.revisions.reload();
        return wasViewed ? "openLatest" : "deleted";
    }

    async reload(): Promise<void> {
        const input = this.lastLoadInput;
        if (!input) {
            return;
        }
        await this.load(input);
    }

    async copyUnsavedEdits(): Promise<void> {
        const notifier = this.notifier;
        if (!notifier) {
            return;
        }
        const edits = this.dialog?.kind === "stale" ? this.dialog.edits : this.unsavedEdits();
        try {
            await notifier.copyText(unsavedEditsAsText(edits));
        } catch {
            // A denied or missing clipboard; the stale dialog stays open, so the edits stay listed.
            notifier.error(EDITS_NOT_COPIED_TEXT);
            return;
        }
        notifier.success(EDITS_COPIED_TEXT);
    }

    dispose(): void {
        // A load still running when the view goes away is dropped.
        this.loadSequence += 1;
        this.buildEndReaction?.();
        this.buildEndReaction = null;
        this.build.dispose();
        this.nodeForm.dispose();
    }

    /**
     * A build ended in a clean latest view: reads the latest revision without the loading
     * overlay and adopts it as a save (Decision 5). The result is dropped when the editor
     * changed meanwhile (an edit, a save, a publish, a dialog or a newer load); an error
     * changes nothing.
     */
    private async quietReload(): Promise<void> {
        const menuId = this.lastLoadInput?.menuId;
        if (!menuId || this.viewingRevision || !this.canReloadQuietly()) {
            return;
        }
        const sequence = this.loadSequence;
        const tree = this.tree;
        const token = this.token;
        const result = await this.getMenu.execute(menuId, "latest");
        if (result.isFail()) {
            // The quiet reload is best effort; the editor keeps what it shows.
            return;
        }
        const details = result.value;
        const adopted = runInAction(() => {
            if (
                sequence !== this.loadSequence ||
                this.tree !== tree ||
                // A publish adopted a newer token meanwhile; the read must not roll it back.
                this.token !== token ||
                !this.canReloadQuietly()
            ) {
                return false;
            }
            this.menu = details.menu;
            this.group = details.group;
            this.record = details.record;
            this.token = details.token;
            this.build.setHasPublished(details.token.publishedRevisionId !== null);
            this.replaceTree(details.menu.tree);
            return true;
        });
        if (adopted) {
            void this.generated.refresh(this.generatedRowsInput());
        }
    }

    /** The list nodes of the working tree go to one preview call (Decision 15). */
    private generatedRowsInput(): GeneratedRowsRefreshInput {
        return {
            menuId: this.lastLoadInput?.menuId ?? "",
            tree: this.tree,
            kinds: this.kinds(),
            enabled: this.permissions.canEdit("menu")
        };
    }

    private canUnpublish(): boolean {
        const token = this.token;
        return (
            token !== null &&
            token.publishedRevisionId !== null &&
            this.permissions.canUnpublish("menu") &&
            !this.group?.duplicating &&
            !this.saving
        );
    }

    private async runUnpublish(): Promise<void> {
        const token = this.token;
        const menuId = this.lastLoadInput?.menuId;
        if (!token || !menuId) {
            return;
        }
        await this.writeRevision("unpublish", null, () =>
            this.unpublishMenu.execute(menuId, token)
        );
    }

    /** A copy in a publishing sync mode switches to Draft mode on unpublish and rollback. */
    private switchesToDraft(): boolean {
        const record = this.record;
        return record !== null && record.source !== null && switchesToDraft(record.syncMode);
    }

    private openModeSwitch(
        action: ModeSwitchAction,
        revisionId: string | null,
        version: number | null
    ): void {
        const text = modeSwitchText({
            action,
            languageLabel: this.languageLabel(this.menu?.language ?? null),
            sourceLanguageLabel: this.languageLabel(this.rootLanguage()),
            syncMode: this.record?.syncMode ?? "",
            version
        });
        this.dialog = { kind: "modeSwitch", action, ...text, revisionId, version };
    }

    /**
     * An unpublish or a rollback: adopts the result as a publish (Decision 5), shows the sync mode
     * toast (Decision 12) or the write error (a stale token opens the stale dialog).
     */
    private async writeRevision(
        action: ModeSwitchAction,
        version: number | null,
        write: () => Promise<Result<MenuWriteResult, MenuWriteError>>
    ): Promise<void> {
        const sequence = this.loadSequence;
        // Callers may have awaited before, so outside the action (MobX strict mode).
        runInAction(() => {
            this.saving = true;
            this.revisions.setError(null);
        });
        const result = await write();
        if (sequence !== this.loadSequence) {
            return;
        }
        if (result.isFail()) {
            const error = result.error;
            runInAction(() => {
                this.saving = false;
                this.showWriteError(error);
            });
            return;
        }
        const written = result.value;
        runInAction(() => {
            this.saving = false;
            this.adoptPublish(written);
            // The next unpublish or rollback of this copy must not offer the switch again.
            if (written.syncModeChanged && this.record) {
                this.record = { ...this.record, syncMode: written.syncModeChanged };
            }
        });
        void this.build.refresh();
        void this.revisions.reload();
        if (written.syncModeChanged === "draft") {
            this.notifier?.info(
                SYNC_MODE_DRAFT_TITLE,
                syncModeDraftMessage(
                    action,
                    version,
                    this.languageLabel(this.menu?.language ?? null)
                )
            );
        }
    }

    /** Clean, not saving and no dialog: a quiet reload can't drop anything the user sees. */
    private canReloadQuietly(): boolean {
        return !this.isDirty() && !this.saving && this.dialog === null;
    }

    /** A read of the load failed: the editor shows its message instead of the menu. */
    private failLoad(message: string): void {
        runInAction(() => {
            this.loading = false;
            this.loadError = message;
        });
    }

    private reset(input: MenuEditorLoadInput): void {
        // The reaction goes first, so the build reset below does not look like a build end.
        this.buildEndReaction?.();
        this.buildEndReaction = null;
        this.build.reset();
        this.revisions.reset();
        this.generated.reset();
        this.nodeForm.reset();
        this.lastLoadInput = input;
        this.loading = true;
        this.loadError = null;
        this.saving = false;
        this.menu = null;
        this.group = null;
        this.record = null;
        this.token = null;
        this.viewingRevision = null;
        this.serverNodeTypes = [];
        this.nodeFields = EMPTY_NODE_FIELDS;
        this.copies = null;
        this.buildStatus = null;
        this.languages = null;
        this.tree = [];
        this.loadedTree = [];
        this.tombstones = [];
        this.selectedId = null;
        this.expandedIds = [];
        this.search = "";
        this.dialog = null;
        this.nodeIssues = {};
        this.generalIssues = [];
    }

    /** Read-only or saving: the tree commands are off (Decision 17). */
    private editingBlocked(): boolean {
        return this.readOnlyReason() !== null || this.saving;
    }

    private isDirty(): boolean {
        return JSON.stringify(this.tree) !== JSON.stringify(this.loadedTree);
    }

    /** Decision 6. */
    private publishDisabledReason(): string | null {
        if (!this.permissions.canPublish("menu")) {
            return PUBLISH_PERMISSION_REASON;
        }
        if (this.build.vm.building) {
            return PUBLISH_BUILDING_REASON;
        }
        if (this.viewingRevision) {
            return PUBLISH_REVISION_REASON;
        }
        if (this.group?.duplicating) {
            return PUBLISH_DUPLICATING_REASON;
        }
        if (this.saving) {
            return PUBLISH_SAVING_REASON;
        }
        const token = this.token;
        if (token && !this.isDirty() && token.publishedRevisionId === token.latestRevisionId) {
            return NOTHING_TO_PUBLISH_REASON;
        }
        return null;
    }

    /** A save replaces the working tree; selection and open state are kept by id (Decision 5). */
    private adoptSave(result: MenuWriteResult): void {
        this.token = result.token;
        this.build.setHasPublished(result.token.publishedRevisionId !== null);
        if (adoptsWriteMenu(result)) {
            this.menu = result.menu;
        }
        this.replaceTree(result.menu.tree);
    }

    /** Working and loaded trees become the given one; selection and open state kept by id. */
    private replaceTree(menuTree: EditorNode[]): void {
        const { tree, tombstones } = splitTombstones(menuTree);
        this.tree = tree;
        this.loadedTree = tree;
        this.tombstones = tombstones;
        if (this.selectedId !== null && !findNode(tree, this.selectedId)) {
            this.selectedId = null;
        }
        const expandedIds = this.expandedIds.filter(id => findNode(tree, id) !== null);
        if (expandedIds.length !== this.expandedIds.length) {
            this.expandedIds = expandedIds;
        }
    }

    /**
     * Publish, rollback and unpublish keep the working tree; the loaded tree follows only a write
     * to the latest revision, and never in a revision view (its tree is the viewed revision's).
     */
    private adoptPublish(result: MenuWriteResult): void {
        this.token = result.token;
        this.build.setHasPublished(result.token.publishedRevisionId !== null);
        const viewing = this.viewingRevision;
        if (viewing) {
            if (result.menu.id === viewing.id) {
                this.viewingRevision = { ...viewing, status: result.menu.status };
            }
            return;
        }
        if (!adoptsWriteMenu(result)) {
            return;
        }
        const { tree, tombstones } = splitTombstones(result.menu.tree);
        this.menu = result.menu;
        this.loadedTree = tree;
        this.tombstones = tombstones;
    }

    /** Validation issues, the stale dialog or the message; the edits and the token stay. */
    private showWriteError(error: MenuWriteError): void {
        if (error.is("NavigationMenus/Menu/ValidationError")) {
            const issues = error.data?.issues;
            const mapped = mapValidationIssues(Array.isArray(issues) ? issues : []);
            this.nodeIssues = mapped.byNode;
            this.generalIssues = mapped.general;
            const firstNode = this.firstNodeWithIssues();
            if (firstNode !== null) {
                this.select(firstNode);
            }
            this.notifier?.error(FIX_ERRORS_TEXT);
            return;
        }
        if (error.is("NavigationMenus/Menu/Stale")) {
            const data: Partial<NavigationMenuStaleErrorData> = error.data ?? {};
            const cause = STALE_CAUSES.find(item => item === data.cause) ?? "editor";
            const edits = this.unsavedEdits();
            const isCopy = this.record !== null && this.record.source !== null;
            // The stale dialog can't be dismissed, so nothing may stack on it.
            this.build.closeDetails();
            this.dialog = {
                kind: "stale",
                cause,
                text: staleSaveText({
                    cause,
                    savedBy: typeof data.savedBy === "string" ? data.savedBy : null,
                    savedOn: typeof data.savedOn === "string" ? data.savedOn : null,
                    sourceLanguageLabel: isCopy ? this.languageLabel(this.rootLanguage()) : null,
                    editCount: edits.length
                }),
                edits
            };
            return;
        }
        this.notifier?.error(error.message);
    }

    /** In tree order. */
    private firstNodeWithIssues(): string | null {
        const walk = (nodes: EditorNode[]): string | null => {
            for (const item of nodes) {
                if (Object.hasOwn(this.nodeIssues, item.id)) {
                    return item.id;
                }
                const found = walk(item.children);
                if (found !== null) {
                    return found;
                }
            }
            return null;
        };
        return walk(this.tree);
    }

    private unsavedEdits(): UnsavedEdit[] {
        const fields = this.nodeFields.fields;
        return describeUnsavedEdits({
            loaded: this.loadedTree,
            working: this.tree,
            typeLabel: type => this.typeLabel(type),
            fieldLabel: fieldId => fields.find(field => field.fieldId === fieldId)?.label ?? fieldId
        });
    }

    private searchActive(): boolean {
        return this.search.trim() !== "";
    }

    private filterIds(): string[] | null {
        return searchNodes(this.tree, this.search, type => this.typeLabel(type));
    }

    private kinds(): NodeKindResolver {
        return createNodeKinds(this.nodeTypes());
    }

    private typeLabel(type: string): string {
        return this.serverNodeTypes.find(item => item.type === type)?.label ?? type;
    }

    /** The title, or the type label when it is empty. */
    private nodeTitle(node: EditorNode): string {
        return node.title || this.typeLabel(node.type);
    }

    private movePosition(id: string, direction: MoveDirection): NodePosition | null {
        switch (direction) {
            case "up":
                return moveUpPosition(this.tree, id);
            case "down":
                return moveDownPosition(this.tree, id);
            case "indent":
                return indentPosition(this.tree, id);
            case "outdent":
                return outdentPosition(this.tree, id);
        }
    }

    /** `moveNode` drops the subtree on an unknown or descendant target, so every move passes here first. */
    private canApplyMove(id: string, to: NodePosition): boolean {
        if (isSamePosition(this.tree, id, to)) {
            return false;
        }
        return canMoveTo(this.tree, id, to, this.kinds()) === null;
    }

    /** Opens the new parent with its ancestors, so the moved node stays visible. */
    private applyMove(id: string, to: NodePosition): void {
        this.tree = moveNode(this.tree, id, to);
        if (to.parentId === null) {
            return;
        }
        const openIds = [...nodePath(this.tree, to.parentId).map(item => item.id), to.parentId];
        const missing = openIds.filter(item => !this.expandedIds.includes(item));
        if (missing.length > 0) {
            this.expandedIds = [...this.expandedIds, ...missing];
        }
    }

    /** An unknown node can't be retyped; children need a type that holds them (Decision 23). */
    private typeChangeRefusal(node: EditorNode, nodeType: EditorNodeType): string | null {
        const kinds = this.kinds();
        if (!kinds.isKnown(node.type)) {
            return UNKNOWN_TYPE_REASON;
        }
        if (node.children.length > 0 && nodeType.expands) {
            return typeChildrenRefusal(nodeType.label, countDescendants(node));
        }
        if (nodeType.expands && !kinds.expands(node.type)) {
            const listNodeCount = countListNodes(this.tree, kinds);
            if (listNodeCount >= MAX_LIST_NODES) {
                return listLimitRefusal(listNodeCount);
            }
        }
        return null;
    }

    /**
     * Sets the type with the new type's default data; `overrides` and `expandPlacement` go (the
     * server rejects a leftover); title, visibility, open-in, extensions and children stay.
     */
    private applyTypeChange(id: string, nodeType: EditorNodeType): void {
        this.updateNode(id, {
            type: nodeType.type,
            data: nodeType.config?.defaultData?.() ?? {},
            overrides: undefined,
            expandPlacement: undefined
        });
    }

    /** A selection inside the removed subtree moves to the removed node's parent. */
    private removeFromTree(id: string): void {
        const path = nodePath(this.tree, id);
        const parentId = path.length > 0 ? path[path.length - 1].id : null;
        const selectionRemoved =
            this.selectedId !== null &&
            (this.selectedId === id ||
                nodePath(this.tree, this.selectedId).some(item => item.id === id));
        this.tree = removeNode(this.tree, id);
        if (selectionRemoved) {
            this.selectedId = parentId;
        }
    }

    private status(): EditorStatus {
        if (this.viewingRevision) {
            return revisionStatus(this.viewingRevision.status);
        }
        if (!this.token || !this.menu) {
            return "draft";
        }
        return editorStatus(this.token, this.menu.status);
    }

    private readOnlyReason(): EditorReadOnlyReason | null {
        if (!this.permissions.canEdit("menu")) {
            return "permission";
        }
        if (this.viewingRevision) {
            return "revision";
        }
        if (this.group?.duplicating) {
            return "duplicating";
        }
        return null;
    }

    private nodeTypes(): EditorNodeType[] {
        return this.serverNodeTypes.map(nodeType => {
            const config = this.configs.find(item => item.type === nodeType.type) ?? null;
            return {
                type: nodeType.type,
                label: nodeType.label,
                group: nodeType.group,
                expands: nodeType.expands,
                icon: config?.icon ?? null,
                description: config?.description ?? null,
                config
            };
        });
    }

    /** The original's language comes from its build status entry (Decision 18). */
    private rootLanguage(): string | null {
        const group = this.group;
        if (!group) {
            return null;
        }
        const entry = this.buildStatus?.languages.find(item => item.menuId === group.rootMenuId);
        if (entry) {
            return entry.language;
        }
        return group.rootMenuId === this.menu?.menuId ? this.menu.language : null;
    }

    private languageOptions(): LanguageSwitchOption[] {
        const group = this.group;
        const menuId = this.menu?.menuId;
        if (!group || !menuId) {
            return [];
        }
        const original: LanguageSwitchOption = {
            menuId: group.rootMenuId,
            label: `${this.languageLabel(this.rootLanguage())} · original`,
            current: group.rootMenuId === menuId
        };
        const copies = (this.copies?.copies ?? []).map(copy => ({
            menuId: copy.menuId,
            label: `${this.languageLabel(copy.language)} · copy`,
            current: copy.menuId === menuId
        }));
        return [original, ...copies];
    }

    /** The language name when known, else the code (Decision 18). */
    private languageLabel(language: string | null): string {
        if (!language) {
            return ANY_LANGUAGE_LABEL;
        }
        return this.languages?.find(item => item.code === language)?.name ?? language;
    }
}

export const MenuEditorPresenter = Abstraction.createImplementation({
    implementation: MenuEditorPresenterImpl,
    dependencies: [
        GetMenuUseCase,
        ListNodeTypesUseCase,
        ListNodeFieldsUseCase,
        GetMenuCopiesUseCase,
        GetMenuBuildStatusUseCase,
        UpdateMenuUseCase,
        PublishMenuUseCase,
        UnpublishMenuUseCase,
        DeleteMenuRevisionUseCase,
        NavigationMenuPermissions,
        LocalStorage,
        BuildStatusPresenter,
        RevisionsPresenter,
        GeneratedRowsPresenter,
        NodeFormPresenter,
        [ListLanguagesUseCase, { optional: true }]
    ]
});
