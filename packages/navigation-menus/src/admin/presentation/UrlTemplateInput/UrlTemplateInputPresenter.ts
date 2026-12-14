import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import type { TrailingSlashMode } from "~/shared/TrailingSlashMode.js";
import type { SettingPlaceholder } from "~/admin/domain/settings/SettingPlaceholder.js";
import type { SettingPreview } from "~/admin/domain/settings/SettingPreview.js";
import { ListSettingPlaceholdersUseCase } from "~/admin/features/ListSettingPlaceholders/abstractions.js";
import { PreviewSettingUseCase } from "~/admin/features/PreviewSetting/abstractions.js";
import { UrlTemplateInputPresenter as Abstraction } from "./abstractions.js";
import type { IUrlTemplateInputPresenter } from "./abstractions.js";
import type { UrlTemplateInputInit } from "./abstractions.js";
import type { UrlTemplateInputVm } from "./abstractions.js";
import { PlaceholderToken } from "./PlaceholderToken.js";
import { PreviewUrl } from "./PreviewUrl.js";
import { QuickPlaceholders } from "./QuickPlaceholders.js";
import { PLACEHOLDERS_FAILED_TEXT } from "./previewMessages.js";
import { PREVIEW_FAILED_TEXT } from "./previewMessages.js";
import { PREVIEW_LINE_PREFIX } from "./previewMessages.js";
import { PreviewMessage } from "./previewMessages.js";

/** After the last change of the value, while focused. */
const DEBOUNCE_MS = 600;

type Context = Record<string, unknown> | null;

class UrlTemplateInputPresenterImpl implements IUrlTemplateInputPresenter {
    private settingKey = "";
    private value = "";
    private context: Context = null;
    private readOnly = false;
    private baseUrl: string | null = null;
    private trailingSlash: TrailingSlashMode | null = null;
    private onChange: (value: string) => void = () => undefined;

    private focused = false;
    private menuOpen = false;
    /** A pointer press is in progress anywhere on the page. */
    private pointerPressed = false;
    /** Focus left during a pointer press: the visit ends once the press (and its click) is over. */
    private blurPending = false;
    private blurTimer: ReturnType<typeof setTimeout> | null = null;

    private placeholders: SettingPlaceholder[] = [];
    private placeholdersLoaded = false;
    private placeholdersLoading = false;
    private placeholdersError: string | null = null;
    private placeholdersRequest = 0;

    private lastPreviewedValue: string | null = null;
    private previewLoading = false;
    private previewUrl: string | null = null;
    private previewMessage: string | null = null;
    private previewWarnings: string[] = [];
    private previewRequestId = 0;
    private timer: ReturnType<typeof setTimeout> | null = null;

    constructor(
        private readonly listPlaceholders: ListSettingPlaceholdersUseCase.Interface,
        private readonly previewSetting: PreviewSettingUseCase.Interface
    ) {
        makeAutoObservable<
            UrlTemplateInputPresenterImpl,
            | "onChange"
            | "timer"
            | "placeholdersRequest"
            | "previewRequestId"
            | "pointerPressed"
            | "blurPending"
            | "blurTimer"
        >(this, {
            onChange: observableRef,
            timer: false,
            pointerPressed: false,
            blurPending: false,
            blurTimer: false,
            placeholdersRequest: false,
            previewRequestId: false
        });
    }

    get vm(): UrlTemplateInputVm {
        return {
            value: this.value,
            readOnly: this.readOnly,
            focused: this.focused,
            showPlaceholders: (this.focused || this.menuOpen) && !this.readOnly,
            menuOpen: this.menuOpen,
            placeholders: this.placeholders,
            quickPlaceholders: QuickPlaceholders.from(this.placeholders),
            placeholdersLoading: this.placeholdersLoading,
            placeholdersError: this.placeholdersError,
            previewLoading: this.previewLoading,
            previewUrl: this.previewUrl,
            previewMessage: this.previewMessage,
            previewLine: this.previewLine,
            previewWarnings: this.previewWarnings
        };
    }

    private get previewLine(): string | null {
        if (this.previewUrl) {
            const url = PreviewUrl.from(this.baseUrl, this.previewUrl, this.trailingSlash);
            return `${PREVIEW_LINE_PREFIX}${url.text()}`;
        }
        return this.previewMessage;
    }

    init(input: UrlTemplateInputInit): void {
        const sameScope =
            input.settingKey === this.settingKey &&
            JSON.stringify(input.context) === JSON.stringify(this.context);

        this.settingKey = input.settingKey;
        this.value = input.value;
        if (!sameScope || this.context === null) {
            this.context = input.context;
        }
        this.readOnly = input.readOnly;
        this.baseUrl = input.baseUrl;
        this.trailingSlash = input.trailingSlash;
        this.onChange = input.onChange;

        if (!sameScope) {
            this.resetPlaceholders();
        }
        // A read-only (or inherited) row shows no preview; a later editable row starts without one.
        if (!sameScope || input.readOnly) {
            this.resetPreview();
        }
        // A read-only row has no focus visit, so a later editable row starts with a fresh one.
        if (input.readOnly) {
            this.focused = false;
            this.menuOpen = false;
        }
    }

    focus(): void {
        this.cancelPendingBlur();
        if (this.focused || this.readOnly) {
            return;
        }
        this.focused = true;
        this.openPlaceholders();
        if (this.value !== this.lastPreviewedValue) {
            this.clearTimer();
            void this.runPreview();
        }
    }

    blur(): void {
        /*
         * Hiding the row now would move whatever sits below the field before the press ends, so
         * the release, and with it the click, would land elsewhere.
         */
        if (this.pointerPressed) {
            this.blurPending = true;
            return;
        }
        this.endFocus();
    }

    pointerDown(): void {
        this.pointerPressed = true;
    }

    pointerUp(): void {
        this.pointerPressed = false;
        if (!this.blurPending) {
            return;
        }
        this.blurPending = false;
        // The next tick: the click of this press is dispatched right after the release.
        this.blurTimer = setTimeout(() => {
            this.blurTimer = null;
            this.endFocus();
        }, 0);
    }

    setMenuOpen(open: boolean): void {
        this.menuOpen = open;
        if (open) {
            this.openPlaceholders();
            return;
        }
        /*
         * Relies on the admin-ui DropdownMenu (Radix, modal by default) returning focus to its
         * trigger in the row when it closes, so the row stays; the next blur hides it.
         */
        this.focused = true;
    }

    openPlaceholders(): void {
        if (this.placeholdersLoaded || this.placeholdersLoading) {
            return;
        }
        void this.loadPlaceholders();
    }

    insert(key: string, start: number, end: number): number {
        if (this.readOnly) {
            return end;
        }
        const length = this.value.length;
        const startInValue = Math.max(start, 0);
        const from = Math.min(startInValue, length);
        const endInValue = Math.max(end, from);
        const to = Math.min(endInValue, length);
        const placeholder = this.placeholders.find(item => item.key === key);
        const token = PlaceholderToken.from(key, placeholder?.kind ?? null).text();
        const before = this.value.slice(0, from);
        const after = this.value.slice(to);
        this.setValue(`${before}${token}${after}`);
        return from + token.length;
    }

    setValue(value: string): void {
        this.value = value;
        this.onChange(value);
        if ((this.focused || this.menuOpen) && !this.readOnly) {
            this.schedulePreview();
        }
    }

    dispose(): void {
        this.clearTimer();
        this.cancelPendingBlur();
        this.pointerPressed = false;
        this.placeholdersRequest++;
        this.previewRequestId++;
    }

    private endFocus(): void {
        this.focused = false;
    }

    private cancelPendingBlur(): void {
        this.blurPending = false;
        if (this.blurTimer) {
            clearTimeout(this.blurTimer);
            this.blurTimer = null;
        }
    }

    private async loadPlaceholders(): Promise<void> {
        const request = ++this.placeholdersRequest;
        this.startPlaceholders();
        const result = await this.listPlaceholders.execute(this.settingKey, this.context);
        if (request !== this.placeholdersRequest) {
            return;
        }
        if (result.isFail()) {
            this.failPlaceholders();
            return;
        }
        this.finishPlaceholders(result.value);
    }

    private startPlaceholders(): void {
        this.placeholdersLoading = true;
        this.placeholdersError = null;
    }

    private finishPlaceholders(placeholders: SettingPlaceholder[]): void {
        this.placeholders = placeholders;
        this.placeholdersLoaded = true;
        this.placeholdersLoading = false;
    }

    private failPlaceholders(): void {
        this.placeholdersError = PLACEHOLDERS_FAILED_TEXT;
        this.placeholdersLoading = false;
    }

    private resetPlaceholders(): void {
        this.placeholdersRequest++;
        this.placeholders = [];
        this.placeholdersLoaded = false;
        this.placeholdersLoading = false;
        this.placeholdersError = null;
    }

    private schedulePreview(): void {
        this.clearTimer();
        this.timer = setTimeout(() => {
            this.timer = null;
            void this.runPreview();
        }, DEBOUNCE_MS);
    }

    private clearTimer(): void {
        if (this.timer) {
            clearTimeout(this.timer);
            this.timer = null;
        }
    }

    private async runPreview(): Promise<void> {
        if (this.context === null) {
            return;
        }
        const request = ++this.previewRequestId;
        if (this.value === "") {
            // Nothing to preview: a result of an earlier value would describe another URL.
            this.clearPreviewResult();
            return;
        }
        this.lastPreviewedValue = this.value;
        this.previewLoading = true;
        const result = await this.previewSetting.execute(this.settingKey, this.value, this.context);
        if (request !== this.previewRequestId) {
            return;
        }
        if (result.isFail()) {
            this.failPreview();
            return;
        }
        this.showPreview(result.value);
    }

    private failPreview(): void {
        // A re-focus with the same value retries a failed call.
        this.lastPreviewedValue = null;
        this.showPreviewMessage(PREVIEW_FAILED_TEXT, []);
    }

    private showPreview(preview: SettingPreview): void {
        const warnings = preview.warnings.map(warning => warning.message);
        if (preview.url) {
            this.previewUrl = preview.url;
            this.previewMessage = null;
            this.previewWarnings = warnings;
            this.previewLoading = false;
            return;
        }
        this.showPreviewMessage(PreviewMessage.from(preview), warnings);
    }

    private showPreviewMessage(message: string, warnings: string[]): void {
        this.previewUrl = null;
        this.previewMessage = message;
        this.previewWarnings = warnings;
        this.previewLoading = false;
    }

    private resetPreview(): void {
        this.clearTimer();
        this.previewRequestId++;
        this.clearPreviewResult();
    }

    private clearPreviewResult(): void {
        this.lastPreviewedValue = null;
        this.previewLoading = false;
        this.previewUrl = null;
        this.previewMessage = null;
        this.previewWarnings = [];
    }
}

export const UrlTemplateInputPresenter = Abstraction.createImplementation({
    implementation: UrlTemplateInputPresenterImpl,
    dependencies: [ListSettingPlaceholdersUseCase, PreviewSettingUseCase]
});
