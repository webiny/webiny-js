import { makeAutoObservable } from "mobx";
import { compareStructural } from "mobx";
import { computed } from "mobx";
import { observableRef } from "mobx";
import { reaction } from "mobx";
import { runInAction } from "mobx";
import type { IReactionDisposer } from "mobx";
import { LocalStorage } from "@webiny/app/features/localStorage/abstractions.js";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { LanguageDto } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import { KeptRowsReport } from "~/admin/presentation/ListQuery/KeptRowsReport.js";
import type { KeptFormState } from "~/admin/config/KeptFormState.js";
import type { NodeTypeConfig } from "~/admin/config/types.js";
import type { SettingsFieldConfig } from "~/admin/config/types.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuNodeIssue } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";
import type { MenuCopyItem } from "~/admin/domain/MenuCopyItem.js";
import type { MenuCopyRoot } from "~/admin/domain/MenuCopyItem.js";
import type { MenuDetails } from "~/admin/domain/MenuDetails.js";
import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";
import type { MenuRecordData } from "~/admin/domain/MenuDetails.js";
import type { MenuRevisionData } from "~/admin/domain/MenuDetails.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import { LanguageOptionText } from "~/admin/domain/LanguageOptionText.js";
import type { NavigationMenuStaleErrorData } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationIssue } from "~/admin/domain/errors.js";
import { EditorTree } from "~/admin/domain/menuTree/EditorTree.js";
import { EditorTreeMoves } from "~/admin/domain/menuTree/EditorTreeMoves.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { NodeKindResolver } from "~/admin/domain/menuTree/EditorNode.js";
import type { NodePosition } from "~/admin/domain/menuTree/EditorNode.js";
import { NodeLabels } from "~/admin/domain/menuTree/NodeLabels.js";
import type { UnsavedEdit } from "~/admin/domain/menuTree/UnsavedEdits.js";
import { UnsavedEdits } from "~/admin/domain/menuTree/UnsavedEdits.js";
import type { EditorNodePatch } from "~/admin/domain/menuTree/EditorTreeEdits.js";
import { EditorTreeEdits } from "~/admin/domain/menuTree/EditorTreeEdits.js";
import type { NodeFieldsData } from "~/admin/domain/NodeFieldDefinition.js";
import type { NodeTypeInfo } from "~/admin/domain/NodeTypeInfo.js";
import type { SettingsWarning } from "~/admin/domain/settings/SettingsWarning.js";
import { GetMenuUseCase } from "~/admin/features/GetMenu/abstractions/index.js";
import { ListNodeFieldsUseCase } from "~/admin/features/ListNodeFields/abstractions/index.js";
import { ListNodeTypesUseCase } from "~/admin/features/ListNodeTypes/abstractions/index.js";
import { LoadMenuEditorUseCase } from "~/admin/features/LoadMenuEditor/abstractions/index.js";
import { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
import { DeleteMenuRevisionUseCase } from "~/admin/features/DeleteMenuRevision/abstractions/index.js";
import { PublishMenuUseCase } from "~/admin/features/PublishMenu/abstractions/index.js";
import { UnpublishMenuUseCase } from "~/admin/features/UnpublishMenu/abstractions/index.js";
import { UpdateMenuUseCase } from "~/admin/features/UpdateMenu/abstractions/index.js";
import type { UpdateMenuInput } from "~/admin/features/UpdateMenu/abstractions/index.js";
import { MenuNodeId } from "~/shared/MenuNodeId.js";
import { MAX_LIST_NODES } from "~/shared/menuTree.js";
import { MAX_NODE_DEPTH } from "~/shared/menuTree.js";
import { MenuEditorPresenter as Abstraction } from "./abstractions.js";
import { TypeChangeText } from "./TypeChangeText.js";
import { ListLimitReachedText } from "~/admin/presentation/MenuEditor/AddNodeDialog/ListLimitReachedText.js";
import { BuildStatusPresenter } from "./BuildStatus/abstractions.js";
import { RevisionsPresenter } from "./Revisions/abstractions.js";
import { GeneratedRowsPresenter } from "./GeneratedRows/abstractions.js";
import type { GeneratedRowsLoadInput } from "./GeneratedRows/abstractions.js";
import { NodeFormPresenter } from "./NodeForm/abstractions.js";
import { ListPreviewPresenter } from "./ListPreview/abstractions.js";
import { MenuSettingsPresenter } from "./MenuSettings/abstractions.js";
import { LanguageCopiesPresenter } from "~/admin/presentation/LanguageCopies/abstractions.js";
import { DuplicateMenuPresenter } from "~/admin/presentation/Lifecycle/DuplicateMenu/abstractions.js";
import { DetachCopyPresenter } from "~/admin/presentation/Lifecycle/DetachCopy/abstractions.js";
import { DeleteMenuPresenter } from "~/admin/presentation/Lifecycle/DeleteMenu/abstractions.js";
import type { MenuDeleteBlockedCopy } from "~/admin/presentation/Lifecycle/DeleteMenu/abstractions.js";
import { BlockedCopy } from "~/admin/presentation/Lifecycle/DeleteMenu/BlockedCopy.js";
import { DetachCopyText } from "~/admin/presentation/Lifecycle/DetachCopyText.js";
import { MenuActionState } from "~/admin/domain/MenuActionState.js";
import type { MenuActionPermissions } from "~/admin/domain/MenuActionState.js";
import type { MenuActionSubject } from "~/admin/domain/MenuActionState.js";
import { CopyEditorPresenter } from "./CopyEditor/abstractions.js";
import type { CopyEditorHost } from "./CopyEditorHost.js";
import { SHARED_REASONS } from "~/admin/domain/sharedReasons.js";
import type { EditorDialog } from "./abstractions.js";
import type { EditorNodeType } from "./abstractions.js";
import type { EditorReadOnlyReason } from "./abstractions.js";
import type { EditorStatus } from "./abstractions.js";
import type { LanguageSwitchOption } from "./abstractions.js";
import type { MenuEditorInitInput } from "./abstractions.js";
import type { MenuEditorLoadInput } from "./abstractions.js";
import type { MenuEditorVm } from "./abstractions.js";
import type { MoveDirection } from "./abstractions.js";
import type { RevisionDeleteOutcome } from "./abstractions.js";
import type { SiblingDirection } from "./abstractions.js";
import type { StaleCause } from "./abstractions.js";
import type { ViewedRevision } from "./abstractions.js";
import { AddNodeDialogPresenter } from "./AddNodeDialog/AddNodeDialogPresenter.js";
import { EditorCopies } from "./EditorCopies.js";
import type { EditorCopiesHost } from "./EditorCopiesHost.js";
import type { EditorNotifier } from "./EditorNotifier.js";
import { EditorNodeKindResolver } from "./EditorNodeKindResolver.js";
import type { MenuIssues } from "./ValidationIssues.js";
import type { NodeValidationIssues } from "./ValidationIssues.js";
import { ValidationIssues } from "./ValidationIssues.js";
import { MenuDraft } from "./MenuDraft.js";
import { MenuEditorStatus } from "./MenuEditorStatus.js";
import type { MenuWriteError } from "./MenuWriteError.js";
import { MoveInCopyPreference } from "./MoveInCopyPreference.js";
import { NotBuiltMembers } from "./NotBuiltMembers.js";
import { NodeTreePresenter } from "./NodeTree/NodeTreePresenter.js";
import { NodeFormFocusPresenter } from "./NodeFormFocus/NodeFormFocusPresenter.js";
import type { NotBuiltMembersHost } from "./NotBuiltMembersHost.js";
import { QuietReload } from "./QuietReload.js";
import type { QuietReloadHost } from "./QuietReloadHost.js";
import { RevisionWriteConfirmText } from "./RevisionWriteConfirmText.js";
import { RevisionWrites } from "./RevisionWrites.js";
import type { RevisionOpener } from "./RevisionOpener.js";
import { PendingRevisionIssues } from "./PendingRevisionIssues/abstractions.js";
import type { RevisionWritesHost } from "./RevisionWritesHost.js";
import { NodeSearch } from "./NodeSearch.js";
import { StaleSaveText } from "./StaleSaveText.js";
import { WriteAdoption } from "./WriteAdoption.js";

const ANY_LANGUAGE_LABEL = "Any language";
const SEARCH_MOVE_REASON = "Clear the search to move nodes.";
const FILTER_MOVE_REASON = "Show all nodes to move them.";
const LIST_CHILDREN_REASON = "List nodes get their children from their list.";
const UNKNOWN_TYPE_REASON = "Unknown types can't be edited.";
const DEPTH_REASON = `The menu is ${MAX_NODE_DEPTH} levels deep here.`;
const TOP_LEVEL_TEXT = "Top level";
const PATH_SEPARATOR = " › ";
const DONT_ASK_AGAIN = "1";
const EMPTY_NODE_FIELDS: NodeFieldsData = { fields: [], layout: [] };
const NO_MENU_ISSUES: MenuIssues = { title: null, settings: {} };
const MENU_WARNING_LEVEL = "menu";
const NODE_WARNING_LEVEL = "node";
const STALE_CAUSES: StaleCause[] = ["sync", "editor", "publish"];
const PUBLISH_BUILDING_REASON = "A build is running. Publish when it finishes.";
const PUBLISH_REVISION_REASON = "Open the latest revision to publish.";
const PUBLISH_SAVING_REASON = "Wait for the save to finish.";
const NOTHING_TO_PUBLISH_REASON = "Nothing to publish: the latest revision is live.";
const SAVED_TEXT = "Menu saved.";
// Loader texts over the editor while a write runs.
const SAVING_TEXT = "Saving…";
const PUBLISHING_TEXT = "Publishing…";
const FIX_ERRORS_TEXT = "Fix the errors before saving.";
const CONDITION_WITHOUT_VALUE_TEXT = "Condition without a value";
const FIX_SETTINGS_ERRORS_TEXT = "Fix the errors in Menu settings before saving.";
const OPEN_SETTINGS_TEXT = "Open";
const EDITS_COPIED_TEXT = "Edits copied.";
const EDITS_NOT_COPIED_TEXT = "Couldn't copy your edits.";

class MenuEditorPresenterImpl
    implements
        Abstraction.Interface,
        QuietReloadHost,
        NotBuiltMembersHost,
        RevisionWritesHost,
        EditorCopiesHost,
        CopyEditorHost
{
    notifier: EditorNotifier | null = null;
    revisionOpener: RevisionOpener | null = null;
    private configs: NodeTypeConfig[] = [];
    /** The route params of the last `load`; a delete of the latest revision loads them again. */
    lastLoadInput: MenuEditorLoadInput | null = null;
    /**
     * Set when the view goes away. One presenter serves one route, so a load or a
     * quiet reload that ends later has nothing to show and must start nothing.
     */
    disposed = false;
    /** The overlay text while `saving`: a publish says so, every other write saves. */
    private savingText: string = SAVING_TEXT;
    private loading = false;
    private loadError: string | null = null;
    saving = false;
    menu: MenuRevisionData | null = null;
    group: MenuGroupData | null = null;
    record: MenuRecordData | null = null;
    token: MenuEditToken | null = null;
    viewingRevision: ViewedRevision | null = null;
    private serverNodeTypes: NodeTypeInfo[] = [];
    private nodeFields: NodeFieldsData = EMPTY_NODE_FIELDS;
    copies: MenuCopyItem[] = [];
    copyRoot: MenuCopyRoot | null = null;
    /** The first build status read; the build status presenter starts with it. */
    private buildStatus: MenuBuildStatus | null = null;
    private languages: LanguageDto[] | null = null;
    tree: EditorNode[] = [];
    private loadedTree: EditorNode[] = [];
    tombstones: EditorNode[] = [];
    private selectedId: string | null = null;
    private expandedIds: string[] = [];
    private search = "";
    dialog: EditorDialog | null = null;
    private nodeIssues: Record<string, NodeValidationIssues> = {};
    private generalIssues: string[] = [];
    /** Bumped when a rejected write selects a flagged node: the form focuses its first error. */
    private focusErrors = 0;
    /** Bumped by every save: the selected node's data form shows its own errors. */
    private saveAttempts = 0;
    /** What each node's data form keeps while the node is not selected, by node id. */
    private keptForms: Record<string, KeptFormState> = {};
    /** The nodes a refused save found with unfinished keys, until their form reports none. */
    private fixErrorIds: string[] = [];
    menuIssues: MenuIssues = NO_MENU_ISSUES;
    saveWarnings: SettingsWarning[] = [];
    readonly draft: MenuDraft;
    private buildEndReaction: IReactionDisposer | null = null;
    private owedReloadReaction: IReactionDisposer | null = null;
    private readonly quietReload: QuietReload;
    readonly notBuiltMembers = new NotBuiltMembers(this);
    private readonly revisionWrites: RevisionWrites;
    private readonly editorCopies: EditorCopies;
    readonly nodeTree: NodeTreePresenter;
    readonly addNodeDialog: AddNodeDialogPresenter;
    readonly nodeFormFocus: NodeFormFocusPresenter;
    /** The settings field configs last handed to `menuSettings`, so `init` skips the same ones. */
    private settingsFieldConfigs: SettingsFieldConfig[] | null = null;
    /** `delete` is a reserved word: no parameter property. */
    readonly delete: DeleteMenuPresenter.Interface;

    constructor(
        private readonly getMenu: GetMenuUseCase.Interface,
        private readonly listNodeTypes: ListNodeTypesUseCase.Interface,
        private readonly listNodeFields: ListNodeFieldsUseCase.Interface,
        private readonly loadMenuEditor: LoadMenuEditorUseCase.Interface,
        private readonly updateMenu: UpdateMenuUseCase.Interface,
        private readonly publishMenu: PublishMenuUseCase.Interface,
        private readonly unpublishMenu: UnpublishMenuUseCase.Interface,
        private readonly deleteMenuRevision: DeleteMenuRevisionUseCase.Interface,
        public readonly permissions: NavigationMenuPermissions.Interface,
        private readonly localStorage: LocalStorage.Interface,
        public readonly build: BuildStatusPresenter.Interface,
        public readonly revisions: RevisionsPresenter.Interface,
        public readonly generated: GeneratedRowsPresenter.Interface,
        public readonly nodeForm: NodeFormPresenter.Interface,
        public readonly listPreview: ListPreviewPresenter.Interface,
        public readonly menuSettings: MenuSettingsPresenter.Interface,
        public readonly languageCopies: LanguageCopiesPresenter.Interface,
        public readonly duplicate: DuplicateMenuPresenter.Interface,
        public readonly detach: DetachCopyPresenter.Interface,
        deletePresenter: DeleteMenuPresenter.Interface,
        public readonly copyEditor: CopyEditorPresenter.Interface,
        private readonly pendingIssues: PendingRevisionIssues.Interface,
        private readonly listLanguages: ListLanguagesUseCase.Interface | undefined
    ) {
        this.delete = deletePresenter;
        this.draft = new MenuDraft();
        this.quietReload = new QuietReload(this, getMenu);
        this.revisionWrites = new RevisionWrites(
            this,
            publishMenu,
            unpublishMenu,
            deleteMenuRevision,
            pendingIssues
        );
        this.editorCopies = new EditorCopies(this);
        this.nodeTree = new NodeTreePresenter(this);
        this.addNodeDialog = new AddNodeDialogPresenter(this);
        this.nodeFormFocus = new NodeFormFocusPresenter();
        makeAutoObservable<
            MenuEditorPresenterImpl,
            | "configs"
            | "serverNodeTypes"
            | "nodeFields"
            | "copies"
            | "copyRoot"
            | "buildStatus"
            | "languages"
            | "loadedTree"
            | "expandedIds"
            | "nodeIssues"
            | "generalIssues"
            | "keptForms"
            | "fixErrorIds"
            | "buildEndReaction"
            | "owedReloadReaction"
            | "quietReload"
            | "revisionWrites"
            | "editorCopies"
            | "getMenu"
            | "listNodeTypes"
            | "listNodeFields"
            | "loadMenuEditor"
            | "updateMenu"
            | "publishMenu"
            | "unpublishMenu"
            | "deleteMenuRevision"
            | "localStorage"
            | "pendingIssues"
            | "listLanguages"
            | "settingsFieldConfigs"
        >(this, {
            vm: computed,
            notifier: false,
            revisionOpener: false,
            configs: observableRef,
            lastLoadInput: false,
            disposed: false,
            menu: observableRef,
            group: observableRef,
            record: observableRef,
            token: observableRef,
            viewingRevision: observableRef,
            serverNodeTypes: observableRef,
            nodeFields: observableRef,
            copies: observableRef,
            copyRoot: observableRef,
            buildStatus: observableRef,
            languages: observableRef,
            tree: observableRef,
            loadedTree: observableRef,
            tombstones: observableRef,
            expandedIds: observableRef,
            dialog: observableRef,
            nodeIssues: observableRef,
            generalIssues: observableRef,
            keptForms: observableRef,
            fixErrorIds: observableRef,
            menuIssues: observableRef,
            saveWarnings: observableRef,
            draft: false,
            buildEndReaction: false,
            owedReloadReaction: false,
            quietReload: false,
            notBuiltMembers: false,
            revisionWrites: false,
            editorCopies: false,
            nodeTree: false,
            addNodeDialog: false,
            nodeFormFocus: false,
            settingsFieldConfigs: false,
            build: false,
            revisions: false,
            generated: false,
            nodeForm: false,
            listPreview: false,
            menuSettings: false,
            languageCopies: false,
            duplicate: false,
            detach: false,
            delete: false,
            copyEditor: false,
            getMenu: false,
            listNodeTypes: false,
            listNodeFields: false,
            loadMenuEditor: false,
            updateMenu: false,
            publishMenu: false,
            unpublishMenu: false,
            deleteMenuRevision: false,
            permissions: false,
            localStorage: false,
            pendingIssues: false,
            listLanguages: false
        });
        // First: `vm` reads the copy filter, and the attaches below may observe `vm` at once.
        copyEditor.attach(this);
        build.attach(this);
        revisions.attach(this);
        nodeForm.attach(this);
        listPreview.attach(this);
        menuSettings.attach(this);
    }

    get focusErrorRequest(): number {
        return this.focusErrors;
    }

    get saveAttempt(): number {
        return this.saveAttempts;
    }

    get unfinishedKeys(): string[] {
        const selectedId = this.selectedId;
        if (selectedId === null || !Object.hasOwn(this.keptForms, selectedId)) {
            return [];
        }
        return this.keptForms[selectedId].unfinished;
    }

    isIncomplete(nodeId: string): boolean {
        if (!Object.hasOwn(this.keptForms, nodeId)) {
            return false;
        }
        return this.keptForms[nodeId].unfinished.length > 0;
    }

    hasFixErrors(nodeId: string): boolean {
        return Object.hasOwn(this.nodeIssues, nodeId) || this.fixErrorIds.includes(nodeId);
    }

    showsUnfinished(nodeId: string): boolean {
        return this.fixErrorIds.includes(nodeId);
    }

    keptState(nodeId: string): unknown {
        return Object.hasOwn(this.keptForms, nodeId) ? this.keptForms[nodeId].state : null;
    }

    keepForm(nodeId: string, state: KeptFormState | null): void {
        if (this.readOnlyReason() !== null || !EditorTree.findNode(this.tree, nodeId)) {
            return;
        }
        const current = Object.hasOwn(this.keptForms, nodeId) ? this.keptForms[nodeId] : null;
        if (!compareStructural(current, state)) {
            const keptForms = { ...this.keptForms };
            if (state) {
                keptForms[nodeId] = state;
            } else {
                delete keptForms[nodeId];
            }
            this.keptForms = keptForms;
        }
        if (!state || state.unfinished.length === 0) {
            this.dropFixErrors([nodeId]);
        }
    }

    get vm(): MenuEditorVm {
        const menu = this.menu;
        const record = this.record;
        const token = this.token;
        const readOnlyReason = this.readOnlyReason();
        const isCopy = record !== null && record.source !== null;
        const listNodeCount = EditorTree.countListNodes(this.tree, this.kinds());
        const actions = this.actionState();
        return {
            loading: this.loading,
            loadError: this.loadError,
            menuId: this.lastLoadInput?.menuId ?? "",
            groupId: this.group?.groupId ?? "",
            title: this.title(),
            identifier: this.group?.slug ?? "",
            slugLocked: this.group?.slugLocked ?? false,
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
            readOnlyActionReason: MenuEditorPresenterImpl.readOnlyActionReason(readOnlyReason),
            viewingRevision: this.viewingRevision,
            dirty: this.isDirty,
            saving: this.saving,
            savingText: this.saving ? this.savingText : null,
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
            moveDisabledReason: this.moveDisabledReason(),
            dialog: this.dialog,
            publishDisabledReason: this.publishDisabledReason(),
            nodeIssues: this.nodeIssues,
            fixErrorIds: this.fixErrorIds,
            incompleteIds: this.incompleteNodes().map(node => node.id),
            generalIssues: this.generalIssues,
            menuIssues: this.menuIssues,
            listNodeCount,
            listLimitReached: listNodeCount >= MAX_LIST_NODES,
            canCreate: this.permissions.canCreate("menu"),
            canEdit: this.permissions.canEdit("menu"),
            canPublish: this.permissions.canPublish("menu"),
            canUnpublish: this.permissions.canUnpublish("menu"),
            canDelete: this.permissions.canDelete("menu"),
            canDetach: actions.canDetach,
            detachDisabledReason: actions.detachDisabledReason,
            canDuplicate: actions.canDuplicate,
            duplicateDisabledReason: actions.duplicateDisabledReason,
            canDeleteMenu: actions.canDelete,
            deleteMenuDisabledReason: actions.deleteDisabledReason,
            canReadSettings: this.permissions.canRead("settings")
        };
    }

    setNotifier(notifier: EditorNotifier): void {
        this.notifier = notifier;
    }

    setRevisionOpener(open: RevisionOpener): void {
        this.revisionOpener = open;
    }

    setNodeTypeConfigs(configs: NodeTypeConfig[]): void {
        this.configs = configs;
    }

    setSettingsFieldConfigs(configs: SettingsFieldConfig[]): void {
        this.settingsFieldConfigs = configs;
        this.menuSettings.setRegistrations(configs);
    }

    init(input: MenuEditorInitInput): void {
        if (input.notifier !== this.notifier) {
            this.setNotifier(input.notifier);
        }
        if (input.openRevision !== this.revisionOpener) {
            this.setRevisionOpener(input.openRevision);
        }
        if (input.nodeTypeConfigs !== this.configs) {
            this.setNodeTypeConfigs(input.nodeTypeConfigs);
        }
        if (input.settingsFieldConfigs !== this.settingsFieldConfigs) {
            this.setSettingsFieldConfigs(input.settingsFieldConfigs);
        }
    }

    async load(input: MenuEditorLoadInput): Promise<void> {
        this.reset(input);

        const languages = this.listLanguages ? this.listLanguages.execute() : Promise.resolve(null);

        /*
         * One request for the menu data; node types, node fields and languages answer from the
         * session cache after the first editor open.
         */
        const [loadResult, nodeTypesResult, nodeFieldsResult, languagesResult] = await Promise.all([
            this.loadMenuEditor.execute(input.menuId, input.revision ?? "latest"),
            this.listNodeTypes.execute(),
            this.listNodeFields.execute(),
            languages
        ]);
        if (this.disposed) {
            return;
        }
        if (loadResult.isFail()) {
            this.failLoad(loadResult.error.message);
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
        const { menu: details, copies, copyRoot, buildStatus } = loadResult.value;
        const nodeTypes = nodeTypesResult.value;
        const nodeFields = nodeFieldsResult.value;
        // A failed language read leaves the editor without names: the codes are the labels.
        const languageList = languagesResult?.isOk() ? languagesResult.value : null;
        runInAction(() => {
            const { tree, tombstones } = EditorTree.splitTombstones(details.menu.tree);
            const isRevisionView =
                input.revision !== null && input.revision !== details.token.latestRevisionId;

            this.menu = details.menu;
            this.draft.adopt(details.menu);
            this.group = details.group;
            this.record = details.record;
            this.token = details.token;
            this.viewingRevision = null;
            if (isRevisionView) {
                this.viewingRevision = {
                    id: details.menu.id,
                    version: details.menu.version,
                    status: details.menu.status
                };
            }
            this.serverNodeTypes = nodeTypes;
            this.nodeFields = nodeFields;
            this.copies = copies;
            this.copyRoot = copyRoot;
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
            const storedIssues = this.pendingIssues.take(details.menu.id);
            if (storedIssues !== null) {
                this.openWithIssues(storedIssues);
            }
        });
        this.copyEditor.start();
        this.buildEndReaction = reaction(
            () => this.build.endedBuilds,
            () => {
                void this.quietReload.run();
                this.copyEditor.buildEnded();
                void this.revisions.reload();
            }
        );
        this.owedReloadReaction = reaction(
            () => this.quietReload.owed && this.canReloadQuietly(),
            due => {
                if (due) {
                    void this.quietReload.run();
                }
            }
        );
    }

    select(nodeId: string | null): void {
        this.selectedId = nodeId;
        if (nodeId === null) {
            return;
        }
        const ancestorIds = EditorTree.nodePath(this.tree, nodeId).map(ancestor => ancestor.id);
        this.reveal(ancestorIds);
    }

    reveal(ids: string[]): void {
        const missing = ids.filter(id => !this.expandedIds.includes(id));
        if (missing.length > 0) {
            this.applyExpanded([...this.expandedIds, ...missing]);
        }
    }

    setExpandedIds(ids: string[]): void {
        this.applyExpanded(ids);
    }

    refreshPreview(nodeId: string): void {
        const node = EditorTree.findNode(this.tree, nodeId);
        if (!node || !this.kinds().expands(node.type)) {
            return;
        }
        void this.generated.load(this.generatedRowsLoadInput([node]));
    }

    openAddNode(parentId: string | null): void {
        if (this.editingBlocked()) {
            return;
        }
        if (parentId === null) {
            this.addNodeDialog.reset();
            this.dialog = { kind: "addNode", parentId, positionText: TOP_LEVEL_TEXT };
            return;
        }
        const parent = EditorTree.findNode(this.tree, parentId);
        if (!parent || this.addChildDisabledReason(parentId) !== null) {
            return;
        }
        const path = [...EditorTree.nodePath(this.tree, parentId), parent].map(item =>
            this.nodeLabel(item)
        );
        this.addNodeDialog.reset();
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
        if (
            nodeType.expands &&
            EditorTree.countListNodes(this.tree, this.kinds()) >= MAX_LIST_NODES
        ) {
            return;
        }
        if (parentId !== null) {
            if (
                !EditorTree.findNode(this.tree, parentId) ||
                this.addChildDisabledReason(parentId) !== null
            ) {
                return;
            }
        }
        const node: EditorNode = {
            id: MenuNodeId.generate(),
            type,
            title: "",
            data: nodeType.config?.defaultData?.() ?? {},
            extensions: {},
            children: []
        };
        this.tree = EditorTreeEdits.insertNode(this.tree, node, parentId);
        if (this.dialog?.kind === "addNode") {
            this.dialog = null;
            this.addNodeDialog.reset();
        }
        // The new node has no title yet, so a search would hide it.
        this.search = "";
        this.select(node.id);
    }

    deleteNode(id: string): void {
        if (this.editingBlocked()) {
            return;
        }
        const node = EditorTree.findNode(this.tree, id);
        if (!node) {
            return;
        }
        if (node.children.length > 0) {
            this.dialog = {
                kind: "deleteNode",
                nodeId: id,
                title: this.nodeLabel(node),
                descendants: EditorTree.countDescendants(node)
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
        const node = EditorTree.findNode(this.tree, id);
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
        // A type that expands holds no children: they move up one level.
        const liftedChildren = nodeType.expands ? node.children.length : 0;
        if (loses || liftedChildren > 0) {
            const oldTypeLabel = this.typeLabel(node.type);
            this.dialog = {
                kind: "changeType",
                nodeId: id,
                type,
                title: MenuEditorPresenterImpl.changeTypeTitle(nodeType.label),
                body: TypeChangeText.from(
                    oldTypeLabel,
                    oldConfig?.fieldLabels ?? [],
                    loses,
                    liftedChildren
                ).toString()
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
        const node = EditorTree.findNode(this.tree, dialog.nodeId);
        const nodeType = this.nodeTypes().find(item => item.type === dialog.type);
        if (!node || !nodeType || this.typeChangeRefusal(node, nodeType) !== null) {
            return;
        }
        if (nodeType.expands && node.children.length > 0) {
            // Collapsed first, so the list node starts no preview read with the old rows gone.
            if (this.expandedIds.includes(node.id)) {
                this.applyExpanded(this.expandedIds.filter(item => item !== node.id));
            }
            this.tree = EditorTreeEdits.liftChildren(this.tree, node.id);
        }
        this.applyTypeChange(node.id, nodeType);
    }

    cancelDialog(): void {
        this.dialog = null;
        this.addNodeDialog.reset();
    }

    moveNodeTo(id: string, to: NodePosition): boolean {
        if (this.editingBlocked() || this.moveDisabledReason() !== null) {
            return false;
        }
        const node = EditorTree.findNode(this.tree, id);
        if (!node || !this.canApplyMove(id, to)) {
            return false;
        }
        const isCopy = this.record !== null && this.record.source !== null;
        const menuId = this.lastLoadInput?.menuId ?? "";
        const storageKey = MoveInCopyPreference.storageKey(menuId);
        if (isCopy && node.sourceNodeId && this.localStorage.get(storageKey) !== DONT_ASK_AGAIN) {
            this.dialog = {
                kind: "moveInCopy",
                nodeId: id,
                to,
                title: this.nodeLabel(node),
                sourceLanguageLabel: this.languageLabel(this.rootLanguage())
            };
            return false;
        }
        this.applyMove(id, to);
        return true;
    }

    moveSelected(direction: MoveDirection): boolean {
        const id = this.selectedId;
        if (id === null || this.editingBlocked() || this.moveDisabledReason() !== null) {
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
        const order = EditorTree.visibleOrder(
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
        const labels = this.labels;
        const filterIds = NodeSearch.ids(
            this.tree,
            text,
            node => labels.of(node),
            type => this.typeLabel(type),
            null
        );
        if (!filterIds) {
            return;
        }
        // In the filter, a node with a child in the filter is an ancestor of a match.
        const filtered = new Set(filterIds);
        const ancestorIds = filterIds.filter(id =>
            (EditorTree.findNode(this.tree, id)?.children ?? []).some(child =>
                filtered.has(child.id)
            )
        );
        this.reveal(ancestorIds);
    }

    updateNode(id: string, patch: EditorNodePatch): void {
        if (this.editingBlocked()) {
            return;
        }
        this.tree = EditorTreeEdits.updateNode(this.tree, id, patch);
        // A list node's count is of its old query; a type change passes here.
        if (Object.hasOwn(patch, "data")) {
            this.generated.clearCounts([id]);
        }
        if (Object.hasOwn(this.nodeIssues, id)) {
            const nodeIssues = { ...this.nodeIssues };
            delete nodeIssues[id];
            this.nodeIssues = nodeIssues;
        }
    }

    /** One tree change for every id; the nodes' validation issues stay. */
    patchNodes(ids: string[], patch: EditorNodePatch): void {
        if (this.editingBlocked()) {
            return;
        }
        let tree = this.tree;
        for (const id of ids) {
            tree = EditorTreeEdits.updateNode(tree, id, patch);
        }
        this.tree = tree;
    }

    setTitle(title: string): void {
        if (this.editingBlocked()) {
            return;
        }
        this.draft.setTitle(title);
        if (this.menuIssues.title !== null) {
            this.menuIssues = { ...this.menuIssues, title: null };
        }
    }

    setMenuSetting(key: string, value: unknown): void {
        if (this.editingBlocked()) {
            return;
        }
        this.draft.setSetting(key, value);
        this.settingChanged(key);
    }

    removeMenuSetting(key: string): void {
        if (this.editingBlocked()) {
            return;
        }
        this.draft.removeSetting(key);
        this.settingChanged(key);
    }

    overrideChanged(nodeId: string, overrideKey: string): void {
        const warnings = this.saveWarnings.filter(
            warning =>
                warning.level !== NODE_WARNING_LEVEL ||
                warning.nodeId !== nodeId ||
                warning.key !== overrideKey
        );
        if (warnings.length !== this.saveWarnings.length) {
            this.saveWarnings = warnings;
        }
    }

    isNodeDataUnchanged(nodeId: string): boolean {
        const node = EditorTree.findNode(this.tree, nodeId);
        const loaded = EditorTree.findNode(this.loadedTree, nodeId);
        if (!node || !loaded) {
            return false;
        }
        return (
            compareStructural(node.data, loaded.data) &&
            (node.expandPlacement ?? "children") === (loaded.expandPlacement ?? "children")
        );
    }

    nodeBuildIssues(nodeId: string): MenuNodeIssue[] {
        const { nodeIssues } = this.build.vm;
        return Object.hasOwn(nodeIssues, nodeId) ? nodeIssues[nodeId] : [];
    }

    confirmMoveInCopy(dontAskAgain: boolean): void {
        const dialog = this.dialog;
        if (dialog?.kind !== "moveInCopy") {
            return;
        }
        this.dialog = null;
        if (dontAskAgain) {
            const menuId = this.lastLoadInput?.menuId ?? "";
            const storageKey = MoveInCopyPreference.storageKey(menuId);
            this.localStorage.set(storageKey, DONT_ASK_AGAIN);
        }
        if (this.editingBlocked() || this.moveDisabledReason() !== null) {
            return;
        }
        if (this.canApplyMove(dialog.nodeId, dialog.to)) {
            this.applyMove(dialog.nodeId, dialog.to);
        }
    }

    addChildDisabledReason(id: string): string | null {
        const node = EditorTree.findNode(this.tree, id);
        if (!node) {
            return null;
        }
        const kinds = this.kinds();
        if (!kinds.isKnown(node.type)) {
            return UNKNOWN_TYPE_REASON;
        }
        if (!EditorTree.canHaveChildren(node, kinds)) {
            return LIST_CHILDREN_REASON;
        }
        if (EditorTree.depthOf(this.tree, id) >= MAX_NODE_DEPTH) {
            return DEPTH_REASON;
        }
        return null;
    }

    async save(): Promise<boolean> {
        return this.saveEdits(false);
    }

    // A publish reads the build status itself and shows its own toast.
    private async saveEdits(publishing: boolean): Promise<boolean> {
        if (this.editingBlocked()) {
            return false;
        }
        const token = this.token;
        const menuId = this.lastLoadInput?.menuId;
        if (!token || !menuId) {
            return false;
        }
        this.saveAttempts++;
        const incompleteIds = this.incompleteNodes().map(node => node.id);
        if (incompleteIds.length > 0) {
            this.fixErrorIds = incompleteIds;
            const incomplete = new Set(incompleteIds);
            const firstId = this.firstNodeIn(incomplete);
            this.select(firstId);
            this.focusErrors++;
            if (firstId !== null) {
                this.nodeFormFocus.request(firstId, this.focusErrors);
            }
            this.notifier?.error(FIX_ERRORS_TEXT);
            return false;
        }
        if (!this.isDirty) {
            return true;
        }
        this.setSaving(true);
        const fields = this.draft.saveFields();
        const input: UpdateMenuInput = { ...fields, menuId, token, tree: this.tree };
        const result = await this.updateMenu.execute(input);
        if (result.isFail()) {
            const error = result.error;
            runInAction(() => {
                this.saving = false;
                this.showWriteError(error);
            });
            return false;
        }
        const saved = result.value;
        this.pendingIssues.clear();
        runInAction(() => {
            this.saving = false;
            this.adoptSave(saved);
            this.nodeIssues = {};
            this.fixErrorIds = [];
            this.dropKeptForms(this.stateOnlyKeptIds());
            this.generalIssues = [];
            this.menuIssues = NO_MENU_ISSUES;
        });
        this.reloadExpandedPreviews();
        if (!publishing) {
            void this.build.refresh();
            this.notifier?.success(SAVED_TEXT);
        }
        return true;
    }

    async publish(): Promise<void> {
        if (this.publishDisabledReason() !== null) {
            return;
        }
        const unsaved = this.isDirty;
        if (unsaved && !(await this.saveEdits(true))) {
            return;
        }
        const token = this.token;
        if (!token || this.saving) {
            return;
        }
        // After the save's `await`, so outside the action (MobX strict mode).
        runInAction(() => {
            this.setSaving(true, PUBLISHING_TEXT);
            /*
             * Publishing starts the group build; its message reads the status back. Marked before
             * the request: the message can come back before the response, and a mark made after
             * it would drop that read.
             */
            this.build.markBuilding();
        });
        const result = await this.publishMenu.execute(token.latestRevisionId, token);
        if (result.isFail()) {
            const error = result.error;
            if (unsaved) {
                this.notifier?.success(SAVED_TEXT);
            }
            runInAction(() => {
                this.saving = false;
                this.showWriteError(error);
            });
            // No build started: a read takes the mark back.
            void this.build.refresh();
            return;
        }
        const published = result.value;
        this.pendingIssues.clear();
        runInAction(() => {
            this.saving = false;
            this.adoptPublish(published);
        });
        void this.revisions.reload();
        this.notifier?.success(RevisionWriteConfirmText.PUBLISHED);
    }

    async publishRevision(revisionId: string, version: number): Promise<void> {
        await this.revisionWrites.publishRevision(revisionId, version);
    }

    async unpublish(): Promise<void> {
        await this.revisionWrites.unpublish();
    }

    async confirmRevisionWrite(): Promise<void> {
        await this.revisionWrites.confirmRevisionWrite();
    }

    deleteRevision(revisionId: string): Promise<RevisionDeleteOutcome> {
        return this.revisionWrites.deleteRevision(revisionId);
    }

    async reload(): Promise<void> {
        const input = this.lastLoadInput;
        if (!input) {
            return;
        }
        await this.load(input);
    }

    closeStaleDialog(): void {
        if (this.dialog?.kind === "stale") {
            this.dialog = null;
        }
    }

    async copyUnsavedEdits(): Promise<void> {
        const notifier = this.notifier;
        if (!notifier) {
            return;
        }
        const edits = this.dialog?.kind === "stale" ? this.dialog.edits : this.unsavedEdits();
        try {
            await notifier.copyText(UnsavedEdits.asText(edits));
        } catch {
            // A denied or missing clipboard; the stale dialog stays open, so the edits stay listed.
            notifier.error(EDITS_NOT_COPIED_TEXT);
            return;
        }
        notifier.success(EDITS_COPIED_TEXT);
    }

    dispose(): void {
        // A load or a quiet reload still running when the view goes away is dropped.
        this.disposed = true;
        this.copyEditor.reset();
        this.buildEndReaction?.();
        this.buildEndReaction = null;
        this.owedReloadReaction?.();
        this.owedReloadReaction = null;
        this.quietReload.forget();
        this.build.dispose();
        this.nodeForm.dispose();
        this.listPreview.dispose();
        this.menuSettings.dispose();
        this.languageCopies.dispose();
        this.duplicate.dispose();
        this.detach.dispose();
        this.delete.dispose();
        this.revisions.reset();
        this.addNodeDialog.reset();
        this.nodeFormFocus.reset();
    }

    openLanguageCopies(): void {
        this.editorCopies.open();
    }

    openDetach(menuId?: string): void {
        const menu = this.menu;
        if (!menu) {
            return;
        }
        if (menuId === undefined || menuId === menu.menuId) {
            this.openOwnDetach(menu);
            return;
        }
        this.openCopyDetach(menuId);
    }

    openDelete(onMenuDeleted: () => void): void {
        const menu = this.menu;
        const group = this.group;
        if (!menu || !group || this.viewingRevision || !this.actionState().canDelete) {
            return;
        }
        const isCopy = this.isCopy();
        let languageLabel: string | null = null;
        let copies: MenuDeleteBlockedCopy[] = [];
        if (isCopy) {
            languageLabel = this.languageLabel(menu.language);
        } else {
            copies = this.blockedCopies();
        }
        const openMenuId = menu.menuId;
        this.delete.open({
            menuId: openMenuId,
            title: menu.title,
            slug: group.slug,
            languageLabel,
            copies,
            onDeleted: deleted => {
                if (this.disposed) {
                    return;
                }
                const deletedText = deleted.text();
                this.notifier?.success(deletedText);
                if (deleted.menuId === openMenuId) {
                    onMenuDeleted();
                    return;
                }
                this.copyRemoved(deleted.menuId);
            }
        });
    }

    private openOwnDetach(menu: MenuRevisionData): void {
        if (!this.actionState().canDetach) {
            return;
        }
        const title = menu.title;
        const languageLabel = this.languageLabel(menu.language);
        this.detach.open({
            menuId: menu.menuId,
            title,
            languageLabel,
            onClosed: detached => {
                if (!detached || this.disposed) {
                    return;
                }
                const text = DetachCopyText.of(title, languageLabel);
                this.notifier?.success(text);
                void this.reload();
            }
        });
    }

    /**
     * A copy of the open original, from the blocked delete dialog: its line's Detach rules apply,
     * and a detached copy leaves the copies.
     */
    private openCopyDetach(menuId: string): void {
        const item = this.copies.find(copy => copy.menuId === menuId);
        if (!item) {
            return;
        }
        const title = item.title;
        const languageLabel = this.languageLabel(item.language);
        const slug = this.group?.slug ?? "";
        const duplicating = this.group?.duplicating ?? false;
        const permissions = this.actionPermissions();
        const context = { languageLabel, permissions };
        const blockedCopy = BlockedCopy.fromCopyItem(item, duplicating, slug, context);
        const line = blockedCopy.toCopy();
        if (!line.canDetach) {
            return;
        }
        this.detach.open({
            menuId,
            title,
            languageLabel,
            onClosed: detached => {
                if (!detached || this.disposed) {
                    return;
                }
                const text = DetachCopyText.of(title, languageLabel);
                this.notifier?.success(text);
                this.delete.copyDetached(menuId);
                this.copyRemoved(menuId);
            }
        });
    }

    /** A copy deleted or detached from the blocked delete dialog leaves the language switcher. */
    private copyRemoved(menuId: string): void {
        this.copies = this.copies.filter(copy => copy.menuId !== menuId);
    }

    private blockedCopies(): MenuDeleteBlockedCopy[] {
        const slug = this.group?.slug ?? "";
        const duplicating = this.group?.duplicating ?? false;
        const permissions = this.actionPermissions();
        const copies: MenuDeleteBlockedCopy[] = [];
        for (const item of this.copies) {
            const languageLabel = this.languageLabel(item.language);
            const context = { languageLabel, permissions };
            const copy = BlockedCopy.fromCopyItem(item, duplicating, slug, context);
            copies.push(copy.toCopy());
        }
        return copies;
    }

    /** The group record is not part of the revision: the token, the draft and `dirty` stay. */
    identifierChanged(group: MenuGroupData): void {
        this.group = group;
    }

    identifierLocked(): void {
        if (this.group) {
            this.group = { ...this.group, slugLocked: true };
        }
    }

    /**
     * The duplicate copies the saved latest revisions: a dirty editor saves first and a revision
     * view opens the latest first.
     */
    openDuplicate(): void {
        const menu = this.menu;
        if (!menu || this.viewingRevision || !this.actionState().canDuplicate) {
            return;
        }
        this.duplicate.open({ menuId: menu.menuId, title: menu.title });
    }

    /** The list nodes go to one preview call; without `canEdit("menu")` none is made. */
    private generatedRowsLoadInput(nodes: EditorNode[]): GeneratedRowsLoadInput {
        return {
            menuId: this.lastLoadInput?.menuId ?? "",
            nodes,
            enabled: this.permissions.canEdit("menu")
        };
    }

    /**
     * Every expanded list node still in the tree reads again in one call, loaded, failed or
     * loading alike; at most `MAX_LIST_NODES` of them, the API's cap.
     */
    reloadExpandedPreviews(): void {
        void this.generated.load(this.generatedRowsLoadInput(this.listNodesOf(this.expandedIds)));
    }

    /** Clean, not saving and no dialog: a quiet reload can't drop anything the user sees. */
    canReloadQuietly(): boolean {
        return !this.isDirty && !this.saving && this.dialog === null;
    }

    adoptQuietReload(details: MenuDetails): void {
        this.menu = details.menu;
        this.group = details.group;
        this.record = details.record;
        this.token = details.token;
        this.draft.adopt(details.menu);
        this.build.setHasPublished(details.token.publishedRevisionId !== null);
        this.replaceTree(details.menu.tree);
    }

    setSaving(value: boolean, text: string = SAVING_TEXT): void {
        this.saving = value;
        this.savingText = text;
    }

    setDialog(dialog: EditorDialog | null): void {
        this.dialog = dialog;
    }

    setRecord(record: MenuRecordData): void {
        this.record = record;
    }

    adoptCopies(data: MenuCopiesData): void {
        this.copies = data.copies;
        this.copyRoot = data.root;
    }

    copyReloaded(): void {
        this.copyEditor.treeReloaded();
    }

    rootMenuId(): string | null {
        return this.group?.rootMenuId ?? null;
    }

    isCopy(): boolean {
        const record = this.record;
        return record !== null && record.source !== null;
    }

    /** The open copy's entry of the copies, with the record's mode (an unpublish switches only it). */
    copyItem(): MenuCopyItem | null {
        const record = this.record;
        const item = this.copies.find(copy => copy.menuId === record?.menuId);
        if (!record || !item) {
            return null;
        }
        return { ...item, syncMode: record.syncMode ?? item.syncMode };
    }

    copyChanged(item: MenuCopyItem): void {
        this.copies = this.copies.map(copy => (copy.menuId === item.menuId ? item : copy));
        const record = this.record;
        if (record?.menuId === item.menuId) {
            this.record = { ...record, syncMode: item.syncMode };
        }
    }

    copiesRead(data: MenuCopiesData): void {
        this.editorCopies.copiesRead(data);
    }

    /** The nodes with save issues and the nodes a refused save found unfinished. */
    validationIds(): ReadonlySet<string> {
        const ids = [...Object.keys(this.nodeIssues), ...this.fixErrorIds];
        return new Set(ids);
    }

    /** The search ∩ the copy filter; reads no view model. */
    shownIds(): ReadonlySet<string> | null {
        const ids = this.filterIds();
        return ids === null ? null : new Set(ids);
    }

    /**
     * The list's action rules for the open menu, plus its unsaved changes; an
     * original has nothing to detach.
     */
    private actionState(): MenuActionState {
        const record = this.record;
        const subject: MenuActionSubject = {
            isRoot: record === null || record.source === null,
            duplicating: this.group?.duplicating ?? false,
            duplicate: null,
            hasUnsavedChanges: this.isDirty,
            viewingRevision: this.viewingRevision !== null
        };
        const permissions = this.actionPermissions();
        return MenuActionState.from(subject, permissions);
    }

    private actionPermissions(): MenuActionPermissions {
        return {
            canCreate: this.permissions.canCreate("menu"),
            canEdit: this.permissions.canEdit("menu"),
            canDelete: this.permissions.canDelete("menu")
        };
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
        this.owedReloadReaction?.();
        this.owedReloadReaction = null;
        this.quietReload.forget();
        this.build.reset();
        this.revisions.reset();
        this.generated.reset();
        this.nodeForm.reset();
        this.listPreview.reset();
        this.copyEditor.reset();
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
        this.copies = [];
        this.copyRoot = null;
        this.buildStatus = null;
        this.languages = null;
        this.tree = [];
        this.loadedTree = [];
        this.tombstones = [];
        this.selectedId = null;
        this.expandedIds = [];
        this.search = "";
        this.dialog = null;
        this.addNodeDialog.reset();
        this.nodeIssues = {};
        this.generalIssues = [];
        this.keptForms = {};
        this.fixErrorIds = [];
        this.menuIssues = NO_MENU_ISSUES;
        this.saveWarnings = [];
        this.nodeFormFocus.reset();
        this.draft.reset();
    }

    /** Read-only, saving or restoring nodes of a copy: the tree commands and Save are off. */
    private editingBlocked(): boolean {
        return this.readOnlyReason() !== null || this.saving || this.copyEditor.isRestoring();
    }

    /**
     * The tree, the menu draft, or a node's data form that keeps unfinished keys or pending rows
     * (the quiet reload and the leave guard).
     */
    private get isDirty(): boolean {
        return (
            !EditorTree.sameTrees(this.tree, this.loadedTree) ||
            this.draft.dirty ||
            this.incompleteNodes().length > 0 ||
            this.hasPendingRows()
        );
    }

    private hasPendingRows(): boolean {
        return Object.keys(this.keptForms).some(id => {
            const state = this.keptForms[id].state;
            return (
                EditorTree.findNode(this.tree, id) !== null &&
                KeptRowsReport.isPendingRows(state) &&
                state.length > 0
            );
        });
    }

    /** The nodes whose kept form has unfinished keys, in tree order. */
    private incompleteNodes(): EditorNode[] {
        const found: EditorNode[] = [];
        const walk = (nodes: EditorNode[]): void => {
            for (const node of nodes) {
                if (this.isIncomplete(node.id)) {
                    found.push(node);
                }
                walk(node.children);
            }
        };
        walk(this.tree);
        return found;
    }

    private stateOnlyKeptIds(): string[] {
        return Object.keys(this.keptForms).filter(id => this.keptForms[id].unfinished.length === 0);
    }

    private dropKeptForms(ids: string[]): void {
        const dropped = ids.filter(id => Object.hasOwn(this.keptForms, id));
        if (dropped.length > 0) {
            const keptForms = { ...this.keptForms };
            for (const id of dropped) {
                delete keptForms[id];
            }
            this.keptForms = keptForms;
        }
        this.dropFixErrors(ids);
    }

    private dropFixErrors(ids: string[]): void {
        if (this.fixErrorIds.some(id => ids.includes(id))) {
            this.fixErrorIds = this.fixErrorIds.filter(id => !ids.includes(id));
        }
    }

    private title(): string {
        const loadedTitle = this.menu?.title ?? "";
        if (!this.menu || this.draft.title.trim() === "") {
            return loadedTitle;
        }
        return this.draft.title;
    }

    private settingChanged(key: string): void {
        if (Object.hasOwn(this.menuIssues.settings, key)) {
            const settings = { ...this.menuIssues.settings };
            delete settings[key];
            this.menuIssues = { ...this.menuIssues, settings };
        }
        const warnings = this.saveWarnings.filter(
            warning => warning.level !== MENU_WARNING_LEVEL || warning.key !== key
        );
        if (warnings.length !== this.saveWarnings.length) {
            this.saveWarnings = warnings;
        }
    }

    private publishDisabledReason(): string | null {
        if (!this.permissions.canPublish("menu")) {
            return SHARED_REASONS.notAllowedToPublish;
        }
        if (this.build.vm.building) {
            return PUBLISH_BUILDING_REASON;
        }
        if (this.viewingRevision) {
            return PUBLISH_REVISION_REASON;
        }
        if (this.group?.duplicating) {
            return SHARED_REASONS.duplicatingReadOnly;
        }
        if (this.saving) {
            return PUBLISH_SAVING_REASON;
        }
        const token = this.token;
        if (token && !this.isDirty && token.publishedRevisionId === token.latestRevisionId) {
            return NOTHING_TO_PUBLISH_REASON;
        }
        return null;
    }

    /**
     * A save replaces the working tree and the draft; selection and open state are kept by id.
     * Its warnings replace the last save's.
     */
    private adoptSave(result: MenuWriteResult): void {
        this.quietReload.forget();
        this.token = result.token;
        this.build.setHasPublished(result.token.publishedRevisionId !== null);
        if (WriteAdoption.adoptsMenu(result)) {
            this.menu = result.menu;
            this.draft.adopt(result.menu);
        }
        this.saveWarnings = result.warnings;
        this.replaceTree(result.menu.tree);
    }

    /** Working and loaded trees become the given one; selection and open state kept by id. */
    private replaceTree(menuTree: EditorNode[]): void {
        const { tree, tombstones } = EditorTree.splitTombstones(menuTree);
        // A count is of the read data: it goes when the node left or its data changed.
        const previous = this.tree;
        const staleCounts = Object.keys(this.generated.vm.lastCounts).filter(id => {
            const next = EditorTree.findNode(tree, id);
            if (!next) {
                return true;
            }
            const previousData = EditorTree.findNode(previous, id)?.data;
            return !compareStructural(next.data, previousData);
        });
        this.generated.clearCounts(staleCounts);
        this.tree = tree;
        this.loadedTree = tree;
        this.tombstones = tombstones;
        if (this.selectedId !== null && !EditorTree.findNode(tree, this.selectedId)) {
            this.selectedId = null;
        }
        const expandedIds = this.expandedIds.filter(id => EditorTree.findNode(tree, id) !== null);
        if (expandedIds.length !== this.expandedIds.length) {
            this.expandedIds = expandedIds;
        }
    }

    /**
     * Publish, rollback and unpublish keep the working tree and the draft's working values; the
     * loaded tree and the draft's loaded values follow only a write to the latest revision, and
     * never in a revision view (its tree is the viewed revision's).
     */
    adoptPublish(result: MenuWriteResult): void {
        this.token = result.token;
        this.build.setHasPublished(result.token.publishedRevisionId !== null);
        const viewing = this.viewingRevision;
        if (viewing) {
            if (result.menu.id === viewing.id) {
                this.viewingRevision = { ...viewing, status: result.menu.status };
            } else if (viewing.status === "published") {
                this.viewingRevision = { ...viewing, status: "unpublished" };
            }
            return;
        }
        if (!WriteAdoption.adoptsMenu(result)) {
            return;
        }
        const { tree, tombstones } = EditorTree.splitTombstones(result.menu.tree);
        this.menu = result.menu;
        this.draft.adoptLoaded(result.menu);
        this.loadedTree = tree;
        this.tombstones = tombstones;
    }

    /** Validation issues, the stale dialog or the message; the edits and the token stay. */
    showWriteError(error: MenuWriteError): void {
        if (error.is("NavigationMenus/Menu/ValidationError")) {
            const issues = error.data?.issues;
            const revisionIssues = Array.isArray(issues) ? issues : [];
            this.applyIssues(revisionIssues);
            if (this.hasMenuIssues()) {
                // The drawer does not open by itself: the toast offers it.
                this.notifier?.errorWithAction(FIX_SETTINGS_ERRORS_TEXT, {
                    text: OPEN_SETTINGS_TEXT,
                    onClick: () => this.menuSettings.open()
                });
                return;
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
                text: StaleSaveText.from({
                    cause,
                    savedBy: typeof data.savedBy === "string" ? data.savedBy : null,
                    savedOn: typeof data.savedOn === "string" ? data.savedOn : null,
                    sourceLanguageLabel: isCopy ? this.languageLabel(this.rootLanguage()) : null,
                    hasEdits: edits.length > 0
                }),
                edits
            };
            return;
        }
        this.notifier?.error(error.message);
    }

    /**
     * Flags the issues' nodes, the general and the menu issues, and selects the first flagged
     * node for the node form to focus.
     */
    private applyIssues(issues: NavigationMenuValidationIssue[]): string | null {
        const mapped = ValidationIssues.map(issues);
        this.nodeIssues = mapped.byNode;
        this.generalIssues = mapped.general;
        this.menuIssues = mapped.menu;
        const issueNodeIds = Object.keys(mapped.byNode);
        const issueIds = new Set(issueNodeIds);
        const firstNode = this.firstNodeIn(issueIds);
        if (firstNode !== null) {
            this.select(firstNode);
            this.focusErrors++;
            this.nodeFormFocus.request(firstNode, this.focusErrors);
        }
        return firstNode;
    }

    /** Issues kept from a refused publish or rollback; with issues in settings only, those open. */
    private openWithIssues(issues: NavigationMenuValidationIssue[]): void {
        const firstNode = this.applyIssues(issues);
        const hasNodeIssues = firstNode !== null;
        if (!this.hasMenuIssues()) {
            return;
        }
        if (hasNodeIssues) {
            this.notifier?.errorWithAction(FIX_SETTINGS_ERRORS_TEXT, {
                text: OPEN_SETTINGS_TEXT,
                onClick: () => this.menuSettings.open()
            });
            return;
        }
        this.menuSettings.open();
    }

    private hasMenuIssues(): boolean {
        return this.menuIssues.title !== null || Object.keys(this.menuIssues.settings).length > 0;
    }

    /** The first of the ids in tree order. */
    private firstNodeIn(ids: ReadonlySet<string>): string | null {
        const walk = (nodes: EditorNode[]): string | null => {
            for (const item of nodes) {
                if (ids.has(item.id)) {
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

    /**
     * Draft edits first, then the tree's, then the nodes with a condition without a value; a
     * setting is named by its field label, else its key.
     */
    private unsavedEdits(): UnsavedEdit[] {
        const fields = this.nodeFields.fields;
        const labels = this.labels;
        const draftEdits = this.draft.edits(key => this.menuSettings.fieldFor(key)?.label ?? key);
        const treeEdits = UnsavedEdits.describe({
            loaded: this.loadedTree,
            working: this.tree,
            nodeLabel: node => labels.of(node),
            typeLabel: type => this.typeLabel(type),
            fieldLabel: fieldId => fields.find(field => field.fieldId === fieldId)?.label ?? fieldId
        });
        const incompleteEdits = this.incompleteNodes().map((node): UnsavedEdit => ({
            nodeId: node.id,
            title: this.nodeLabel(node),
            description: CONDITION_WITHOUT_VALUE_TEXT
        }));
        return [...draftEdits, ...treeEdits, ...incompleteEdits];
    }

    private searchActive(): boolean {
        return this.search.trim() !== "";
    }

    /** The search, the copy filter or both; the filter reads no view model. */
    private filterIds(): string[] | null {
        const filtered = this.copyEditor.filter();
        const only = filtered === null ? null : new Set(filtered.matchIds);
        const labels = this.labels;
        const searched = NodeSearch.ids(
            this.tree,
            this.search,
            node => labels.of(node),
            type => this.typeLabel(type),
            only
        );
        return searched ?? filtered?.ids ?? null;
    }

    private moveDisabledReason(): string | null {
        if (this.searchActive()) {
            return SEARCH_MOVE_REASON;
        }
        return this.copyEditor.filter() === null ? null : FILTER_MOVE_REASON;
    }

    kinds(): NodeKindResolver {
        const nodeTypes = this.nodeTypes();
        return EditorNodeKindResolver.of(nodeTypes);
    }

    private typeLabel(type: string): string {
        return this.serverNodeTypes.find(item => item.type === type)?.label ?? type;
    }

    nodeLabel(node: EditorNode): string {
        return this.labels.of(node);
    }

    private get labels(): NodeLabels {
        return NodeLabels.create({
            typeLabel: type => this.typeLabel(type),
            built: this.build.vm.targetTitles,
            loadedTitle: node => this.nodeForm.loadedTitle(node)
        });
    }

    private movePosition(id: string, direction: MoveDirection): NodePosition | null {
        switch (direction) {
            case "up":
                return EditorTreeMoves.moveUpPosition(this.tree, id);
            case "down":
                return EditorTreeMoves.moveDownPosition(this.tree, id);
            case "indent":
                return EditorTreeMoves.indentPosition(this.tree, id);
            case "outdent":
                return EditorTreeMoves.outdentPosition(this.tree, id);
        }
    }

    /**
     * The list nodes among the ids, in tree order; at most `MAX_LIST_NODES`, since the preview
     * API rejects a bigger batch and would fail every node in it.
     */
    private listNodesOf(ids: string[]): EditorNode[] {
        return EditorTree.listNodesInOrder(this.tree, this.kinds())
            .filter(node => ids.includes(node.id))
            .slice(0, MAX_LIST_NODES);
    }

    /**
     * Opening and closing rows from the tree (`setExpandedIds`, `select`, search), a type change
     * that collapses a node and a delete pass here: only tree nodes stay (preview row ids go), a
     * list node newly in the list loads its preview anew (all of them in one call), a list node
     * that left it drops its preview. Three paths write `expandedIds` directly and are safe
     * without it: `applyMove` only opens parents, which are never list nodes, `replaceTree` only
     * removes ids of nodes that left the tree, and `reset` clears every preview with it.
     */
    private applyExpanded(ids: string[]): void {
        const kinds = this.kinds();
        const previous = this.expandedIds;
        const next = [...new Set(ids)].filter(id => EditorTree.findNode(this.tree, id) !== null);
        this.expandedIds = next;
        const opened = this.listNodesOf(next.filter(id => !previous.includes(id)));
        void this.generated.load(this.generatedRowsLoadInput(opened));
        for (const id of previous) {
            const node = EditorTree.findNode(this.tree, id);
            if (!next.includes(id) && (!node || kinds.expands(node.type))) {
                this.generated.drop(id);
            }
        }
    }

    /** `moveNode` drops the subtree on an unknown or descendant target, so every move passes here first. */
    private canApplyMove(id: string, to: NodePosition): boolean {
        if (EditorTreeMoves.isSamePosition(this.tree, id, to)) {
            return false;
        }
        return EditorTreeMoves.canMoveTo(this.tree, id, to, this.kinds()) === null;
    }

    /** Opens the new parent with its ancestors, so the moved node stays visible. */
    private applyMove(id: string, to: NodePosition): void {
        this.tree = EditorTreeEdits.moveNode(this.tree, id, to);
        if (to.parentId === null) {
            return;
        }
        const openIds = [
            ...EditorTree.nodePath(this.tree, to.parentId).map(item => item.id),
            to.parentId
        ];
        const missing = openIds.filter(item => !this.expandedIds.includes(item));
        if (missing.length > 0) {
            this.expandedIds = [...this.expandedIds, ...missing];
        }
    }

    /** An unknown node can't be retyped; a list type needs room under the list node limit. */
    private typeChangeRefusal(node: EditorNode, nodeType: EditorNodeType): string | null {
        const kinds = this.kinds();
        if (!kinds.isKnown(node.type)) {
            return UNKNOWN_TYPE_REASON;
        }
        if (nodeType.expands && !kinds.expands(node.type)) {
            const listNodeCount = EditorTree.countListNodes(this.tree, kinds);
            if (listNodeCount >= MAX_LIST_NODES) {
                const refusal = ListLimitReachedText.of(listNodeCount);
                return refusal;
            }
        }
        return null;
    }

    /**
     * Sets the type with the new type's default data; `targetTitle`, `overrides` and
     * `expandPlacement` go (the server rejects leftover overrides or placement); title,
     * visibility, open-in, extensions and children stay (for a list type `confirmTypeChange`
     * lifts the children first). The old query's preview goes; an expanded node reads again under
     * a list type or collapses otherwise.
     */
    private applyTypeChange(id: string, nodeType: EditorNodeType): void {
        this.updateNode(id, {
            type: nodeType.type,
            data: nodeType.config?.defaultData?.() ?? {},
            targetTitle: undefined,
            overrides: undefined,
            expandPlacement: undefined
        });
        this.dropKeptForms([id]);
        this.generated.drop(id);
        if (!this.expandedIds.includes(id)) {
            return;
        }
        if (!nodeType.expands) {
            this.applyExpanded(this.expandedIds.filter(item => item !== id));
            return;
        }
        void this.generated.load(this.generatedRowsLoadInput(this.listNodesOf([id])));
    }

    /**
     * A selection inside the removed subtree moves to the removed node's parent; the subtree's
     * open rows close and their previews go (through `applyExpanded`).
     */
    private removeFromTree(id: string): void {
        const removed = EditorTree.findNode(this.tree, id);
        const path = EditorTree.nodePath(this.tree, id);
        const parentId = path.length > 0 ? path[path.length - 1].id : null;
        const selectionRemoved =
            this.selectedId !== null &&
            (this.selectedId === id ||
                EditorTree.nodePath(this.tree, this.selectedId).some(item => item.id === id));
        this.tree = EditorTreeEdits.removeNode(this.tree, id);
        if (selectionRemoved) {
            this.selectedId = parentId;
        }
        if (removed) {
            const subtree = [removed];
            const keptIds = [...Object.keys(this.keptForms), ...this.fixErrorIds];
            const removedKept = keptIds.filter(item => EditorTree.findNode(subtree, item) !== null);
            this.dropKeptForms(removedKept);
            this.applyExpanded(
                this.expandedIds.filter(item => EditorTree.findNode(subtree, item) === null)
            );
            const counted = Object.keys(this.generated.vm.lastCounts);
            const removedCounts = counted.filter(
                item => EditorTree.findNode(subtree, item) !== null
            );
            this.generated.clearCounts(removedCounts);
        }
    }

    private status(): EditorStatus {
        if (this.viewingRevision) {
            return MenuEditorStatus.ofRevision(this.viewingRevision.status);
        }
        if (!this.token || !this.menu) {
            return "draft";
        }
        return MenuEditorStatus.ofMenu(this.token, this.menu.status);
    }

    private static readOnlyActionReason(reason: EditorReadOnlyReason | null): string | null {
        switch (reason) {
            case "permission":
                return SHARED_REASONS.notAllowedToEdit;
            case "revision":
                return SHARED_REASONS.openLatestRevision;
            case "duplicating":
                return SHARED_REASONS.duplicatingReadOnly;
            default:
                return null;
        }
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
                config,
                overridableSettings: nodeType.overridableSettings
            };
        });
    }

    /** The original's language: the copies data's, else its build status entry. */
    rootLanguage(): string | null {
        const group = this.group;
        if (!group) {
            return null;
        }
        if (this.copyRoot) {
            return this.copyRoot.language;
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
            label: `${this.languageOptionText(this.rootLanguage())} · original`,
            current: group.rootMenuId === menuId
        };
        const copies = this.copies.map(copy => ({
            menuId: copy.menuId,
            label: `${this.languageOptionText(copy.language)} · copy`,
            current: copy.menuId === menuId
        }));
        return [original, ...copies];
    }

    /** "<name> (<code>)" for a picker item; the bare label for a menu without a language. */
    private languageOptionText(language: string | null): string {
        if (!language) {
            return ANY_LANGUAGE_LABEL;
        }
        const name = this.languages?.find(item => item.code === language)?.name;
        return LanguageOptionText.from(language, name).toString();
    }

    languageLabel(language: string | null): string {
        if (!language) {
            return ANY_LANGUAGE_LABEL;
        }
        return this.languages?.find(item => item.code === language)?.name ?? language;
    }

    private static changeTypeTitle(typeLabel: string): string {
        return `Change to ${typeLabel}?`;
    }
}

export const MenuEditorPresenter = Abstraction.createImplementation({
    implementation: MenuEditorPresenterImpl,
    dependencies: [
        GetMenuUseCase,
        ListNodeTypesUseCase,
        ListNodeFieldsUseCase,
        LoadMenuEditorUseCase,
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
        ListPreviewPresenter,
        MenuSettingsPresenter,
        LanguageCopiesPresenter,
        DuplicateMenuPresenter,
        DetachCopyPresenter,
        DeleteMenuPresenter,
        CopyEditorPresenter,
        PendingRevisionIssues,
        [ListLanguagesUseCase, { optional: true }]
    ]
});
