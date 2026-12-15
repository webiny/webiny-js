import { makeObservable } from "mobx";
import { observable } from "mobx";
import { observableRef } from "mobx";
import { computed } from "mobx";
import { action } from "mobx";
import { runInAction } from "mobx";
import { LocalDataSource } from "@webiny/app-admin/presentation/listPresenter/LocalDataSource.js";
import type { IDataSourceQuery } from "@webiny/app-admin/presentation/listPresenter/abstractions.js";
import type { LanguageDto } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { MenuSummary } from "~/admin/domain/MenuSummary.js";
import type { ListMenuSummariesUseCase } from "~/admin/features/ListMenuSummaries/abstractions/index.js";
import type { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
import { SHARED_REASONS } from "~/admin/domain/sharedReasons.js";
import { NO_LANGUAGE_FILTER } from "./abstractions.js";
import type { MenuLanguageOption } from "./abstractions.js";
import type { MenuListFilters } from "./abstractions.js";
import type { MenuListRow } from "./abstractions.js";
import { MenuStatusState } from "~/admin/domain/MenuStatusState.js";
import { MenuBuildState } from "~/admin/domain/MenuBuildState.js";
import { MenuTranslationState } from "~/admin/domain/MenuTranslationState.js";
import { MenuActionState } from "~/admin/domain/MenuActionState.js";

const ANY_LANGUAGE_LABEL = "Any language";
const NO_LANGUAGE_LABEL = "No language";
// A build only builds the published revision, so nothing published has nothing to build.
const NOT_PUBLISHED = "Publish the menu first.";

/** Told when a load of the summaries starts and when one (quiet reads too) has loaded. */
export interface MenuSummaryLoadListener {
    loadStarted(): void;
    loaded(summaries: MenuSummary[]): void;
}

/**
 * Every menu of the tenant, loaded once and grouped: copies under their original. Search and sort
 * are answered by `LocalDataSource`; the status and language filters are kept here and applied by
 * `items`, so a filter change does not load.
 */
export class MenuSummaryDataSource extends LocalDataSource<MenuListRow> {
    private _summaries: MenuSummary[] = [];
    private _truncated = false;
    private _languages: LanguageDto[] | null = null;
    private _languagesRequested = false;
    private _filters: MenuListFilters = {};
    private _hidden = new Set<string>();
    /** The last query handed to `super.query`, with its filters. */
    private _lastQuery: IDataSourceQuery | null = null;
    /** Each load, quiet read and building mark takes the next number. */
    private _readSequence = 0;
    /** The number of the newest result applied; a read older than it is dropped. */
    private _appliedSequence = 0;

    constructor(
        private readonly listMenuSummaries: ListMenuSummariesUseCase.Interface,
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly listLanguages: ListLanguagesUseCase.Interface | undefined,
        private readonly loadListener: MenuSummaryLoadListener | null = null
    ) {
        super();
        makeObservable<
            MenuSummaryDataSource,
            | "_summaries"
            | "_truncated"
            | "_languages"
            | "_filters"
            | "_hidden"
            | "summariesById"
            | "groups"
            | "items"
        >(this, {
            _summaries: observableRef,
            _truncated: observable,
            _languages: observableRef,
            _filters: observableRef,
            _hidden: observable,
            summariesById: computed,
            groups: computed,
            items: computed,
            truncated: computed,
            languageOptions: computed,
            hide: action,
            markBuilding: action,
            markDuplicateRunning: action
        });
    }

    override async query(params: IDataSourceQuery): Promise<void> {
        const { filters, ...rest } = params;
        runInAction(() => {
            this._filters = filters ?? {};
        });

        const previous = this._lastQuery;
        if (previous && MenuSummaryDataSource.onlyFiltersChange(previous, params)) {
            this._lastQuery = params;
            return;
        }

        this._lastQuery = params;
        try {
            await super.query({ ...rest, filters: undefined });
        } catch (error) {
            this._lastQuery = null;
            throw error;
        }
    }

    get truncated(): boolean {
        return this._truncated;
    }

    /** Every loaded summary, hidden ones included. */
    get summaries(): MenuSummary[] {
        return this._summaries;
    }

    /** The loaded summary of a menu, hidden ones included. */
    summary(menuId: string): MenuSummary | undefined {
        return this.summariesById.get(menuId);
    }

    get languageOptions(): MenuLanguageOption[] {
        /*
         * Known languages first, then any code a menu uses that the language list lacks
         * (the list failed, is empty, or no longer has that language).
         */
        const known: MenuLanguageOption[] = (this._languages ?? []).map(language => ({
            code: language.code,
            label: language.name
        }));
        const knownCodesList = known.map(option => option.code);
        const knownCodes = new Set(knownCodesList);
        const summaryLanguages = this._summaries.map(summary => summary.language);
        const usedLanguages = new Set(summaryLanguages);
        const unknown: MenuLanguageOption[] = [...usedLanguages]
            .filter((code): code is string => !!code && !knownCodes.has(code))
            .sort()
            .map(code => ({ code, label: code }));
        return [...known, ...unknown, { code: NO_LANGUAGE_FILTER, label: NO_LANGUAGE_LABEL }];
    }

    languageLabel(language: string | null): string {
        if (!language) {
            return ANY_LANGUAGE_LABEL;
        }
        return this._languages?.find(item => item.code === language)?.name ?? language;
    }

    /** Hides a deleted menu for the session: a refresh may still return it (OpenSearch lag). */
    hide(menuId: string): void {
        this._hidden.add(menuId);
    }

    isHidden(menuId: string): boolean {
        return this._hidden.has(menuId);
    }

    /** Shows every loaded menu of the group as building, until a read says otherwise. */
    markBuilding(groupId: string): void {
        // Reads already in flight predate the mark: drop them.
        this._readSequence += 1;
        this._appliedSequence = this._readSequence;
        this._summaries = this._summaries.map(summary => {
            if (summary.groupId === groupId && !summary.build.building) {
                return { ...summary, build: { ...summary.build, building: true } };
            }
            return summary;
        });
    }

    /** Shows every stopped menu of the group as duplicating again, until a read says otherwise. */
    markDuplicateRunning(groupId: string): void {
        // Reads already in flight predate the mark: drop them.
        this._readSequence += 1;
        this._appliedSequence = this._readSequence;
        this._summaries = this._summaries.map(summary => {
            if (summary.groupId !== groupId || !summary.duplicating || !summary.duplicate) {
                return summary;
            }
            return { ...summary, duplicate: { ...summary.duplicate, running: true } };
        });
    }

    /**
     * Reads the summaries again without the list's loading state: the rows are replaced in place,
     * search, filters, sort and expanded groups stay. A failed read keeps the rows.
     */
    async reloadQuietly(): Promise<void> {
        this._readSequence += 1;
        const sequence = this._readSequence;
        const result = await this.listMenuSummaries.execute();
        if (result.isFail()) {
            if (sequence === this._readSequence) {
                this.loadListener?.loaded(this._summaries);
            }
            return;
        }
        const list = result.value;
        if (sequence < this._appliedSequence) {
            return;
        }
        this._appliedSequence = sequence;
        runInAction(() => {
            this._summaries = list.items;
            this._truncated = list.truncated;
        });
        this.loadListener?.loaded(list.items);
    }

    private get summariesById(): Map<string, MenuSummary> {
        const entries = this._summaries.map<[string, MenuSummary]>(summary => [
            summary.menuId,
            summary
        ]);
        return new Map(entries);
    }

    /** Roots (and orphan copies) with all their copies, before filters. */
    private get groups(): MenuListRow[] {
        const visible = this._summaries.filter(summary => !this._hidden.has(summary.menuId));
        const loadedIdsList = visible.map(summary => summary.menuId);
        const loadedIds = new Set(loadedIdsList);
        const copiesByRoot = new Map<string, MenuListRow[]>();
        const roots: MenuSummary[] = [];

        for (const summary of visible) {
            const rootId = summary.rootMenuId;
            const isTopLevel =
                summary.isRoot || !summary.groupId || !rootId || !loadedIds.has(rootId);
            if (isTopLevel) {
                roots.push(summary);
                continue;
            }
            const copies = copiesByRoot.get(rootId) ?? [];
            copies.push(this.toRow(summary, []));
            copiesByRoot.set(rootId, copies);
        }

        return roots.map(root => {
            const copies = copiesByRoot.get(root.menuId) ?? [];
            copies.sort((a, b) => a.languageLabel.localeCompare(b.languageLabel));
            return this.toRow(root, copies);
        });
    }

    protected get items(): MenuListRow[] {
        const { status, language } = this._filters;
        const filtersStatus = !!status && status !== "all";
        if (!filtersStatus && !language) {
            return this.groups;
        }

        const summaries = this.summariesById;
        const matches = (row: MenuListRow): boolean => {
            const summary = summaries.get(row.id);
            if (!summary) {
                return false;
            }
            if (
                filtersStatus &&
                !MenuSummaryDataSource.matchesStatus(summary, row.needsAttention, status)
            ) {
                return false;
            }
            if (!language) {
                return true;
            }
            if (language === NO_LANGUAGE_FILTER) {
                return !summary.language;
            }
            return summary.language === language;
        };

        const rows: MenuListRow[] = [];
        for (const group of this.groups) {
            const copies = group.copies.filter(matches);
            const rootMatches = matches(group);
            if (!rootMatches && copies.length === 0) {
                continue;
            }
            rows.push({ ...group, context: !rootMatches, copies });
        }
        return rows;
    }

    protected async load(): Promise<void> {
        let languages: ReturnType<ListLanguagesUseCase.Interface["execute"]> | null = null;
        if (this.listLanguages && !this._languagesRequested) {
            languages = this.listLanguages.execute();
        }
        this._languagesRequested = true;
        this._readSequence += 1;
        const sequence = this._readSequence;
        this.loadListener?.loadStarted();

        const [listResult, languagesResult] = await Promise.all([
            this.listMenuSummaries.execute(),
            languages
        ]);
        if (listResult.isFail()) {
            // The list presenter shows a failed load as the list's error.
            throw listResult.error;
        }
        const list = listResult.value;
        // A failed language read leaves the list without names: the codes are the labels.
        const languageList = languagesResult?.isOk() ? languagesResult.value : null;

        // A newer read that was applied holds newer summaries; a newer read that failed does not.
        const current = sequence > this._appliedSequence;
        if (current) {
            this._appliedSequence = sequence;
        }
        runInAction(() => {
            if (current) {
                this._summaries = list.items;
                this._truncated = list.truncated;
            }
            if (languageList) {
                this._languages = languageList;
            }
        });
        if (current) {
            this.loadListener?.loaded(list.items);
        }
    }

    protected searchIn(row: MenuListRow): Array<string | null | undefined> {
        return [row.title, row.slug, ...row.copies.flatMap(copy => [copy.title, copy.slug])];
    }

    private toRow(summary: MenuSummary, copies: MenuListRow[]): MenuListRow {
        const build = MenuBuildState.from(summary);
        const groupBuildFailures = build.groupFailures;
        let rebuildDisabledReason: string | null = null;
        if (!this.permissions.canEdit("menu")) {
            rebuildDisabledReason = SHARED_REASONS.notAllowedToRebuild;
        } else if (summary.duplicating && summary.duplicate?.running !== false) {
            rebuildDisabledReason = SHARED_REASONS.duplicating;
        } else if (summary.publishedRevisionId === null) {
            rebuildDisabledReason = NOT_PUBLISHED;
        }

        const actions = MenuActionState.from(summary, {
            canCreate: this.permissions.canCreate("menu"),
            canEdit: this.permissions.canEdit("menu"),
            canDelete: this.permissions.canDelete("menu")
        });

        return {
            id: summary.menuId,
            title: summary.title,
            slug: summary.slug,
            savedOn: summary.savedOn,
            isRoot: summary.isRoot,
            languageLabel: this.languageLabel(summary.language),
            status: MenuStatusState.from(summary).kind,
            build: build.value,
            groupBuildFailures,
            translation: MenuTranslationState.from(summary).value,
            needsAttention: summary.needsAttention || groupBuildFailures !== null,
            context: false,
            modified: {
                bySync: summary.modifiedBySync,
                name: summary.savedBy.displayName,
                savedOn: summary.savedOn
            },
            canOpen: !summary.duplicating,
            canRebuild: rebuildDisabledReason === null,
            rebuildDisabledReason,
            ...actions,
            copies
        };
    }

    /** By lifecycle, not by the shown status: slug conflicts and duplicates stay in their lifecycle filter. */
    private static matchesStatus(
        summary: MenuSummary,
        needsAttention: boolean,
        status: MenuListFilters["status"]
    ): boolean {
        switch (status) {
            case "draft":
                // A menu with pending changes has a draft latest revision: it belongs to its own filter.
                return (
                    (summary.status === "draft" || summary.status === "unpublished") &&
                    !summary.changesPending
                );
            case "published":
                return summary.status === "published" && !summary.changesPending;
            case "changesPending":
                return summary.changesPending;
            case "needsAttention":
                return needsAttention;
            default:
                return true;
        }
    }

    /** The same query apart from its filters: answered by `items`, without loading. */
    private static onlyFiltersChange(previous: IDataSourceQuery, next: IDataSourceQuery): boolean {
        const { filters: previousFilters, ...previousRest } = previous;
        const { filters: nextFilters, ...nextRest } = next;
        return (
            JSON.stringify(previousRest) === JSON.stringify(nextRest) &&
            JSON.stringify(previousFilters ?? {}) !== JSON.stringify(nextFilters ?? {})
        );
    }
}
