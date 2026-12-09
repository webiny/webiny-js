import { makeAutoObservable, observableRef } from "mobx";
import type { SettingPlaceholder } from "~/admin/domain/settings/SettingPlaceholder.js";
import type { SettingPreview } from "~/admin/domain/settings/SettingPreview.js";
import { ListSettingPlaceholdersUseCase } from "~/admin/features/ListSettingPlaceholders/abstractions.js";
import { PreviewSettingUseCase } from "~/admin/features/PreviewSetting/abstractions.js";
import { UrlTemplateInputPresenter as Abstraction } from "./abstractions.js";
import type {
    IUrlTemplateInputPresenter,
    UrlTemplateInputInit,
    UrlTemplateInputVm
} from "./abstractions.js";
import {
    PLACEHOLDERS_FAILED_TEXT,
    PREVIEW_FAILED_TEXT,
    PreviewMessage
} from "./previewMessages.js";

/** After the last change of the value, once a preview was requested. */
const DEBOUNCE_MS = 600;

type Context = Record<string, unknown> | null;

class UrlTemplateInputPresenterImpl implements IUrlTemplateInputPresenter {
    private settingKey = "";
    private value = "";
    private context: Context = null;
    private readOnly = false;
    private onChange: (value: string) => void = () => undefined;

    private placeholders: SettingPlaceholder[] = [];
    private placeholdersLoaded = false;
    private placeholdersLoading = false;
    private placeholdersError: string | null = null;
    private placeholdersRequest = 0;

    private previewRequested = false;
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
            "onChange" | "timer" | "placeholdersRequest" | "previewRequestId"
        >(this, {
            onChange: observableRef,
            timer: false,
            placeholdersRequest: false,
            previewRequestId: false
        });
    }

    get vm(): UrlTemplateInputVm {
        return {
            value: this.value,
            readOnly: this.readOnly,
            placeholders: this.placeholders,
            placeholdersLoading: this.placeholdersLoading,
            placeholdersError: this.placeholdersError,
            canPreview: this.context !== null,
            previewLoading: this.previewLoading,
            previewUrl: this.previewUrl,
            previewMessage: this.previewMessage,
            previewWarnings: this.previewWarnings
        };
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
        this.onChange = input.onChange;

        if (!sameScope) {
            this.resetPlaceholders();
            this.resetPreview();
        }
    }

    openPlaceholders(): void {
        if (this.placeholdersLoaded || this.placeholdersLoading) {
            return;
        }
        void this.loadPlaceholders();
    }

    insert(key: string): void {
        if (this.readOnly) {
            return;
        }
        this.setValue(`${this.value}{${key}}`);
    }

    setValue(value: string): void {
        this.value = value;
        this.onChange(value);
        if (this.previewRequested && this.context !== null) {
            this.schedulePreview();
        }
    }

    preview(): void {
        if (this.context === null) {
            return;
        }
        this.previewRequested = true;
        this.clearTimer();
        void this.runPreview();
    }

    dispose(): void {
        this.clearTimer();
        this.placeholdersRequest++;
        this.previewRequestId++;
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
        this.previewLoading = true;
        const result = await this.previewSetting.execute(this.settingKey, this.value, this.context);
        if (request !== this.previewRequestId) {
            return;
        }
        if (result.isFail()) {
            this.showPreviewMessage(PREVIEW_FAILED_TEXT, []);
            return;
        }
        this.showPreview(result.value);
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
        this.previewRequested = false;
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
