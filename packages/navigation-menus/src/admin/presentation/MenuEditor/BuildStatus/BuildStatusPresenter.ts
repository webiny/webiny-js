import { makeAutoObservable } from "mobx";
import { computed } from "mobx";
import { observableRef } from "mobx";
import { runInAction } from "mobx";
import type { MenuBuildLanguage } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import type { TextWithTime } from "~/admin/domain/TextWithTime.js";
import { GetMenuBuildStatusUseCase } from "~/admin/features/GetMenuBuildStatus/abstractions/index.js";
import { RebuildMenuUseCase } from "~/admin/features/RebuildMenu/abstractions/index.js";
import { StopMenuBuildUseCase } from "~/admin/features/StopMenuBuild/abstractions/index.js";
import { MenuBuildMessages } from "~/admin/features/MenuBuildMessages/abstractions.js";
import type { EditorHost } from "~/admin/presentation/MenuEditor/EditorHost.js";
import { NotBuiltReason } from "~/admin/domain/NotBuiltReason.js";
import { SHARED_REASONS } from "~/admin/domain/sharedReasons.js";
import { BuildStatusPresenter as Abstraction } from "./abstractions.js";
import type { BuildLanguageLine } from "./abstractions.js";
import type { BuildLanguageState } from "./abstractions.js";
import type { BuildStatusKind } from "./abstractions.js";
import type { BuildStatusStartInput } from "./abstractions.js";
import type { BuildStatusVm } from "./abstractions.js";
import { BuildLanguageLineText } from "./BuildLanguageLineText.js";
import { BuildStatusState } from "./BuildStatusState.js";

/** The build message reads the status back; this read only covers a message that never came. */
const FALLBACK_INTERVAL_MS = 60_000;
const REBUILD_UNPUBLISHED_REASON = "Publish the menu first.";
const IDENTIFIER_IN_USE_TEXT = "Identifier in use";
const STOPPED_TEXT = "Stopped · live menu not updated";
const INTERRUPTED_TEXT = "Build didn't finish · live menu not updated";
const LABEL_SEPARATOR = ", ";

class BuildStatusPresenterImpl implements Abstraction.Interface {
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
    /** A build message came and no read has shown the finished build yet. */
    private messageUnread = false;
    endedBuilds = 0;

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
            | "messageUnread"
        >(this, {
            vm: computed,
            host: false,
            disposed: false,
            input: observableRef,
            status: observableRef,
            timer: false,
            sequence: false,
            unsubscribe: false,
            messageUnread: false,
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
            rebuildDisabledReason: BuildStatusPresenterImpl.rebuildDisabledReason(input)
        };
        if (!input || !status) {
            return {
                kind: "notBuilt",
                notBuiltReason: null,
                tag: null,
                building: false,
                languages: [],
                failedLabels: [],
                failedExplanation: null,
                liveCount: 0,
                totalCount: 0,
                detailsOpen: this.detailsOpen,
                nodeIssues: {},
                targetTitles: {},
                ...permission
            };
        }
        const languages: BuildLanguageLine[] = status.languages.map(language => {
            const state = BuildStatusPresenterImpl.languageState(language);
            const errorMessage = language.error?.message ?? null;
            return {
                menuId: language.menuId,
                label: input.languageLabel(language.language),
                state,
                builtAt: language.builtAt,
                errorMessage,
                text: BuildLanguageLineText.of(state, errorMessage),
                reason: state === "notBuilt" ? this.reason(language.menuId, status) : null
            };
        });
        const failedLabels = languages
            .filter(line => line.state === "failed")
            .map(line => line.label);
        let failedExplanation: string | null = null;
        if (failedLabels.length > 0) {
            const labels = failedLabels.join(LABEL_SEPARATOR);
            failedExplanation = `Rebuild runs the whole menu: it retries ${labels} and rebuilds the live languages.`;
        }
        const totalCount = status.languages.filter(
            language => language.builtAt !== null || language.error !== null
        ).length;
        const liveCount = status.languages.filter(
            language => language.builtAt !== null && language.error === null
        ).length;
        const kind = BuildStatusState.of(status, input.menuId);
        return {
            kind,
            notBuiltReason: kind === "notBuilt" ? this.reason(input.menuId, status) : null,
            tag: BuildStatusPresenterImpl.tag(
                kind,
                status,
                input.menuId,
                failedLabels,
                liveCount,
                totalCount
            ),
            building: status.building,
            languages,
            failedLabels,
            failedExplanation,
            liveCount,
            totalCount,
            detailsOpen: this.detailsOpen,
            nodeIssues: input.latest ? status.nodeIssues : {},
            targetTitles: status.targetTitles,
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
        this.messageUnread = false;
        this.status = input.status;
        this.detailsOpen = false;
        this.unsubscribe?.();
        // Any tab's build of the group: read the status whether or not this tab shows it building.
        this.unsubscribe = this.buildMessages.subscribe(groupId => {
            if (groupId === this.input?.groupId) {
                this.messageUnread = true;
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
        const result = await this.getMenuBuildStatus.execute(input.menuId);
        if (sequence !== this.sequence) {
            return;
        }
        // A failed read keeps the last status; the fallback read goes on while it says building.
        if (result.isOk()) {
            const status = result.value;
            const wasBuilding = this.status?.building ?? false;
            runInAction(() => {
                this.status = status;
                if (!status.building && (wasBuilding || this.messageUnread)) {
                    this.messageUnread = false;
                    this.endedBuilds += 1;
                }
            });
        }
        this.schedule();
    }

    async rebuild(): Promise<void> {
        const input = this.input;
        if (!input?.canEdit || !input.hasPublished) {
            return;
        }
        /*
         * Marked before the request: the build message can come back before the response,
         * and a mark made after it would drop that message's read.
         */
        this.markBuilding();
        const result = await this.rebuildMenu.execute(input.menuId);
        if (result.isFail()) {
            this.host?.notifier?.error(result.error.message);
            // No build started: a read takes the mark back.
            void this.refresh();
        }
    }

    async stop(): Promise<void> {
        const input = this.input;
        if (!input?.canEdit) {
            return;
        }
        const result = await this.stopMenuBuild.execute(input.menuId);
        if (result.isFail()) {
            this.host?.notifier?.error(result.error.message);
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
    private static rebuildDisabledReason(input: BuildStatusStartInput | null): string | null {
        if (!input) {
            return null;
        }
        if (!input.canEdit) {
            return SHARED_REASONS.notAllowedToRebuild;
        }
        return input.hasPublished ? null : REBUILD_UNPUBLISHED_REASON;
    }

    /** The group-level `slugConflict` and `outdated` of the refreshed status apply to every line. */
    private reason(menuId: string, status: MenuBuildStatus): string | null {
        const member = this.host?.notBuiltMembers.member(menuId);
        if (!member) {
            return null;
        }
        const reason = NotBuiltReason.from({
            ...member,
            slugConflict: status.slugConflict,
            stopped: status.outdated
        });
        return reason.toString();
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

    private static tag(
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
            case "stopped": {
                const stopped = status.stopReason === "stopped";
                return text(stopped ? STOPPED_TEXT : INTERRUPTED_TEXT);
            }
            case "live": {
                const own = status.languages.find(language => language.menuId === menuId);
                return {
                    before: BuildLanguageLineText.LIVE_BEFORE,
                    time: own?.builtAt ?? null,
                    after: ""
                };
            }
            case "notBuilt":
                return text(BuildLanguageLineText.NOT_BUILT);
        }
    }

    private static languageState(language: MenuBuildLanguage): BuildLanguageState {
        if (language.error) {
            return "failed";
        }
        return language.builtAt ? "live" : "notBuilt";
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
