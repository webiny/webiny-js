import { makeAutoObservable, computed, observableRef, runInAction } from "mobx";
import type { MenuBuildLanguage, MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import type { TextWithTime } from "~/admin/domain/TextWithTime.js";
import { GetMenuBuildStatusUseCase } from "~/admin/features/GetMenuBuildStatus/abstractions.js";
import { RebuildMenuUseCase } from "~/admin/features/RebuildMenu/abstractions.js";
import { StopMenuBuildUseCase } from "~/admin/features/StopMenuBuild/abstractions.js";
import { MenuBuildMessages } from "~/admin/features/MenuBuildMessages/abstractions.js";
import type { EditorHost } from "../EditorHost.js";
import { BuildStatusPresenter as Abstraction } from "./abstractions.js";
import type {
    BuildLanguageLine,
    BuildLanguageState,
    BuildStatusKind,
    BuildStatusStartInput,
    BuildStatusVm,
    IBuildStatusPresenter
} from "./abstractions.js";
import { buildStatusState } from "./buildStatusState.js";

/** The build message reads the status back; this read only covers a message that never came. */
const FALLBACK_INTERVAL_MS = 60_000;
// Decision 14; "Not built", the permission and the unpublished reasons are placeholders.
const REBUILD_PERMISSION_REASON = "You are not allowed to rebuild menus.";
const REBUILD_UNPUBLISHED_REASON = "Publish the menu first.";
const IDENTIFIER_IN_USE_TEXT = "Identifier in use";
const STOPPED_TEXT = "Stopped · live menu not updated";
const NOT_BUILT_TEXT = "Not built";
const LIVE_BEFORE_TEXT = "Live · built ";
const LABEL_SEPARATOR = ", ";

const languageState = (language: MenuBuildLanguage): BuildLanguageState => {
    if (language.error) {
        return "failed";
    }
    return language.builtAt ? "live" : "notBuilt";
};

class BuildStatusPresenterImpl implements IBuildStatusPresenter {
    private host: EditorHost | null = null;
    /** Set by `dispose`, cleared by `start`: no read and no fallback read in between. */
    private disposed = false;
    private input: BuildStatusStartInput | null = null;
    private status: MenuBuildStatus | null = null;
    private detailsOpen = false;
    private timer: ReturnType<typeof setTimeout> | null = null;
    /** Each `start`, `reset` and `refresh` takes the next number; an older read is dropped. */
    private sequence = 0;
    /** Removes the build message listener; set by `start`, called by `reset` and `dispose`. */
    private unsubscribe: (() => void) | null = null;

    constructor(
        private readonly getMenuBuildStatus: GetMenuBuildStatusUseCase.Interface,
        private readonly rebuildMenu: RebuildMenuUseCase.Interface,
        private readonly stopMenuBuild: StopMenuBuildUseCase.Interface,
        private readonly buildMessages: MenuBuildMessages.Interface
    ) {
        makeAutoObservable<
            BuildStatusPresenterImpl,
            | "host"
            | "disposed"
            | "input"
            | "status"
            | "timer"
            | "sequence"
            | "unsubscribe"
            | "getMenuBuildStatus"
            | "rebuildMenu"
            | "stopMenuBuild"
            | "buildMessages"
        >(this, {
            vm: computed,
            host: false,
            disposed: false,
            input: observableRef,
            status: observableRef,
            timer: false,
            sequence: false,
            unsubscribe: false,
            getMenuBuildStatus: false,
            rebuildMenu: false,
            stopMenuBuild: false,
            buildMessages: false
        });
    }

    get vm(): BuildStatusVm {
        const input = this.input;
        const status = this.status;
        const canEdit = input?.canEdit ?? false;
        const hasPublished = input?.hasPublished ?? false;
        const permission = {
            canRebuild: canEdit && hasPublished,
            canStop: canEdit,
            rebuildDisabledReason: this.rebuildDisabledReason(input)
        };
        if (!input || !status) {
            return {
                kind: "notBuilt",
                tag: null,
                building: false,
                languages: [],
                failedLabels: [],
                liveCount: 0,
                totalCount: 0,
                detailsOpen: this.detailsOpen,
                nodeIssues: {},
                ...permission
            };
        }
        const languages: BuildLanguageLine[] = status.languages.map(language => ({
            menuId: language.menuId,
            label: input.languageLabel(language.language),
            state: languageState(language),
            builtAt: language.builtAt,
            errorMessage: language.error?.message ?? null
        }));
        const failedLabels = languages
            .filter(line => line.state === "failed")
            .map(line => line.label);
        const totalCount = status.languages.filter(
            language => language.builtAt !== null || language.error !== null
        ).length;
        const liveCount = status.languages.filter(
            language => language.builtAt !== null && language.error === null
        ).length;
        const kind = buildStatusState(status, input.menuId);
        return {
            kind,
            tag: this.tag(kind, status, input.menuId, failedLabels, liveCount, totalCount),
            building: status.building,
            languages,
            failedLabels,
            liveCount,
            totalCount,
            detailsOpen: this.detailsOpen,
            nodeIssues: input.latest ? status.nodeIssues : {},
            ...permission
        };
    }

    attach(host: EditorHost): void {
        this.host = host;
    }

    start(input: BuildStatusStartInput): void {
        // A view mounted again (StrictMode, Fast Refresh) loads again on the same presenter.
        this.disposed = false;
        this.clearTimer();
        this.sequence += 1;
        this.input = input;
        this.status = input.status;
        this.detailsOpen = false;
        this.unsubscribe?.();
        // Any tab's build of the group: read the status whether or not this tab shows it building.
        this.unsubscribe = this.buildMessages.subscribe(groupId => {
            if (groupId === this.input?.groupId) {
                void this.refresh();
            }
        });
        this.schedule();
    }

    markBuilding(): void {
        const status = this.status;
        if (!status || this.disposed) {
            return;
        }
        this.clearTimer();
        // A read in flight predates the mark: drop it.
        this.sequence += 1;
        this.status = { ...status, building: true };
        this.schedule();
    }

    setHasPublished(hasPublished: boolean): void {
        const input = this.input;
        if (!input || input.hasPublished === hasPublished) {
            return;
        }
        this.input = { ...input, hasPublished };
    }

    async refresh(): Promise<void> {
        const input = this.input;
        if (!input || this.disposed) {
            return;
        }
        this.clearTimer();
        this.sequence += 1;
        const sequence = this.sequence;
        try {
            const status = await this.getMenuBuildStatus.execute(input.menuId);
            if (sequence !== this.sequence) {
                return;
            }
            runInAction(() => {
                this.status = status;
            });
        } catch {
            // The last status stays; the fallback read goes on while it says building.
            if (sequence !== this.sequence) {
                return;
            }
        }
        this.schedule();
    }

    async rebuild(): Promise<void> {
        const input = this.input;
        if (!input?.canEdit || !input.hasPublished) {
            return;
        }
        // Marked before the request: the build message can come back before the response,
        // and a mark made after it would drop that message's read.
        this.markBuilding();
        try {
            await this.rebuildMenu.execute(input.menuId);
        } catch (error) {
            this.host?.notifier?.error(error instanceof Error ? error.message : String(error));
            // No build started: a read takes the mark back.
            void this.refresh();
        }
    }

    async stop(): Promise<void> {
        const input = this.input;
        if (!input?.canEdit) {
            return;
        }
        try {
            await this.stopMenuBuild.execute(input.menuId);
        } catch (error) {
            this.host?.notifier?.error(error instanceof Error ? error.message : String(error));
        }
        await this.refresh();
    }

    openDetails(): void {
        this.detailsOpen = true;
    }

    closeDetails(): void {
        this.detailsOpen = false;
    }

    reset(): void {
        this.clearTimer();
        this.unsubscribe?.();
        this.unsubscribe = null;
        this.sequence += 1;
        this.input = null;
        this.status = null;
        this.detailsOpen = false;
    }

    dispose(): void {
        this.disposed = true;
        this.clearTimer();
        this.unsubscribe?.();
        this.unsubscribe = null;
        // A read still running is dropped.
        this.sequence += 1;
    }

    /** The permission first, then a menu with nothing published (a build builds only that). */
    private rebuildDisabledReason(input: BuildStatusStartInput | null): string | null {
        if (!input) {
            return null;
        }
        if (!input.canEdit) {
            return REBUILD_PERMISSION_REASON;
        }
        return input.hasPublished ? null : REBUILD_UNPUBLISHED_REASON;
    }

    private schedule(): void {
        if (this.disposed || !this.status?.building) {
            return;
        }
        this.timer = setTimeout(() => {
            this.timer = null;
            void this.refresh();
        }, FALLBACK_INTERVAL_MS);
    }

    private clearTimer(): void {
        if (this.timer !== null) {
            clearTimeout(this.timer);
            this.timer = null;
        }
    }

    private tag(
        kind: BuildStatusKind,
        status: MenuBuildStatus,
        menuId: string,
        failedLabels: string[],
        liveCount: number,
        totalCount: number
    ): TextWithTime | null {
        const text = (before: string): TextWithTime => ({ before, time: null, after: "" });
        switch (kind) {
            case "building":
                return null;
            case "identifierInUse":
                return text(IDENTIFIER_IN_USE_TEXT);
            case "failed":
                return text(
                    `${failedLabels.join(LABEL_SEPARATOR)} failed · ${liveCount} of ${totalCount} live`
                );
            case "stopped":
                return text(STOPPED_TEXT);
            case "live": {
                const own = status.languages.find(language => language.menuId === menuId);
                return { before: LIVE_BEFORE_TEXT, time: own?.builtAt ?? null, after: "" };
            }
            case "notBuilt":
                return text(NOT_BUILT_TEXT);
        }
    }
}

export const BuildStatusPresenter = Abstraction.createImplementation({
    implementation: BuildStatusPresenterImpl,
    dependencies: [
        GetMenuBuildStatusUseCase,
        RebuildMenuUseCase,
        StopMenuBuildUseCase,
        MenuBuildMessages
    ]
});
