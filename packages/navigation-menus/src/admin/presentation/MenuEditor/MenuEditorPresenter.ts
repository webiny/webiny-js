import React from "react";
import { makeAutoObservable, computed, observableRef, runInAction } from "mobx";
import { ReactComponent as CategoryIcon } from "@webiny/icons/category.svg";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { LanguageDto } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { NodeTypeConfig } from "~/admin/config/types.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";
import type {
    MenuEditToken,
    MenuGroupData,
    MenuRecordData,
    MenuRevisionData
} from "~/admin/domain/MenuDetails.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import { splitTombstones } from "~/admin/domain/menuTree/splitTombstones.js";
import { nodePath } from "~/admin/domain/menuTree/treeQueries.js";
import type { NodeFieldsData } from "~/admin/domain/NodeFieldDefinition.js";
import type { NodeTypeInfo } from "~/admin/domain/NodeTypeInfo.js";
import { GetMenuUseCase } from "~/admin/features/GetMenu/abstractions.js";
import { GetMenuBuildStatusUseCase } from "~/admin/features/GetMenuBuildStatus/abstractions.js";
import { GetMenuCopiesUseCase } from "~/admin/features/GetMenuCopies/abstractions.js";
import { ListNodeFieldsUseCase } from "~/admin/features/ListNodeFields/abstractions.js";
import { ListNodeTypesUseCase } from "~/admin/features/ListNodeTypes/abstractions.js";
import { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
import { MenuEditorPresenter as Abstraction } from "./abstractions.js";
import type {
    EditorNodeType,
    EditorReadOnlyReason,
    EditorStatus,
    IMenuEditorPresenter,
    LanguageSwitchOption,
    MenuEditorLoadInput,
    MenuEditorVm,
    ViewedRevision
} from "./abstractions.js";
import type { EditorNotifier } from "./EditorNotifier.js";
import { editorStatus, revisionStatus } from "./editorStatus.js";

const ANY_LANGUAGE_LABEL = "Any language";
const EMPTY_NODE_FIELDS: NodeFieldsData = { fields: [], layout: [] };
/** The icon of a server type without an admin registration (Decision 4). */
const FALLBACK_ICON = React.createElement(CategoryIcon);

class MenuEditorPresenterImpl implements IMenuEditorPresenter {
    private notifier: EditorNotifier | null = null;
    private configs: NodeTypeConfig[] = [];
    /** Task 13 reloads with it. */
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
    /** The first build status read; Task 12 starts the build status presenter with it. */
    private buildStatus: MenuBuildStatus | null = null;
    private languages: LanguageDto[] | null = null;
    private tree: EditorNode[] = [];
    private loadedTree: EditorNode[] = [];
    /** Excluded nodes of the loaded tree, kept apart for 7e (Decision 3). */
    private tombstones: EditorNode[] = [];
    private selectedId: string | null = null;
    private expandedIds: string[] = [];

    constructor(
        private readonly getMenu: GetMenuUseCase.Interface,
        private readonly listNodeTypes: ListNodeTypesUseCase.Interface,
        private readonly listNodeFields: ListNodeFieldsUseCase.Interface,
        private readonly getMenuCopies: GetMenuCopiesUseCase.Interface,
        private readonly getMenuBuildStatus: GetMenuBuildStatusUseCase.Interface,
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly listLanguages: ListLanguagesUseCase.Interface | undefined
    ) {
        makeAutoObservable<
            MenuEditorPresenterImpl,
            | "notifier"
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
            | "getMenu"
            | "listNodeTypes"
            | "listNodeFields"
            | "getMenuCopies"
            | "getMenuBuildStatus"
            | "permissions"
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
            getMenu: false,
            listNodeTypes: false,
            listNodeFields: false,
            getMenuCopies: false,
            getMenuBuildStatus: false,
            permissions: false,
            listLanguages: false
        });
    }

    get vm(): MenuEditorVm {
        const menu = this.menu;
        const record = this.record;
        const token = this.token;
        const readOnlyReason = this.readOnlyReason();
        const isCopy = record !== null && record.source !== null;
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
            dirty: JSON.stringify(this.tree) !== JSON.stringify(this.loadedTree),
            saving: this.saving,
            tree: this.tree,
            selectedId: this.selectedId,
            expandedIds: this.expandedIds,
            nodeTypes: this.nodeTypes(),
            nodeFields: this.nodeFields,
            languageOptions: this.languageOptions(),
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

        const languages = this.listLanguages
            ? this.listLanguages.execute().catch(() => null)
            : Promise.resolve(null);

        try {
            const [details, nodeTypes, nodeFields, copies, buildStatus, languageList] =
                await Promise.all([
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
            });
        } catch (error) {
            if (sequence !== this.loadSequence) {
                return;
            }
            runInAction(() => {
                this.loading = false;
                this.loadError = error instanceof Error ? error.message : String(error);
            });
        }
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

    dispose(): void {
        // A load still running when the view goes away is dropped.
        this.loadSequence += 1;
    }

    private reset(input: MenuEditorLoadInput): void {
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
                icon: config?.icon ?? FALLBACK_ICON,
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
        NavigationMenuPermissions,
        [ListLanguagesUseCase, { optional: true }]
    ]
});
