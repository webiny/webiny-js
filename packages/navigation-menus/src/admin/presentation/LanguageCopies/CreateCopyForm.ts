import { makeAutoObservable, runInAction } from "mobx";
import type { MenuCopyPreview } from "~/admin/domain/MenuCopyPreview.js";
import type { SyncMode } from "~/admin/domain/SyncMode.js";
import { SYNC_MODE_OPTIONS } from "~/admin/domain/syncModeOptions.js";
import type { CreateMenuCopyUseCase } from "~/admin/features/CreateMenuCopy/abstractions.js";
import type { PreviewMenuCopyUseCase } from "~/admin/features/PreviewMenuCopy/abstractions.js";
import type { MenuLanguageOption } from "../MenuList/abstractions.js";
import { SHARED_REASONS } from "../sharedReasons.js";
import type { CreateCopyVm } from "./abstractions.js";

const DUPLICATING_CODE = "NavigationMenus/Menu/Duplicating";
// Placeholder: the languages read failed (final review M5).
const LANGUAGES_FAILED = "Couldn't load the languages.";

/** The languages a copy can be created in, as the drawer has read them. */
export interface CreateCopyLanguages {
    options: MenuLanguageOption[];
    loading: boolean;
    failed: boolean;
}

export interface CreateCopyFormInput {
    rootMenuId: string;
    canPublish: boolean;
}

/**
 * The "Create language copy" dialog (Decision 7), built with `new` by the language copies
 * presenter. One `previewMenuCopy` per language pick; a newer pick drops an older answer.
 */
export class CreateCopyForm {
    private language: string | null = null;
    private syncMode: SyncMode;
    private preview: MenuCopyPreview | null = null;
    private previewLoading = false;
    private languageTaken = false;
    private creating = false;
    private error: string | null = null;
    /** Counts the language picks: an answer for an older pick is dropped. */
    private previewSeq = 0;
    private disposed = false;

    constructor(
        private readonly previewMenuCopy: PreviewMenuCopyUseCase.Interface,
        private readonly createMenuCopy: CreateMenuCopyUseCase.Interface,
        private readonly input: CreateCopyFormInput
    ) {
        this.syncMode = input.canPublish ? "publishWhenTranslated" : "draft";
        makeAutoObservable<
            CreateCopyForm,
            "previewMenuCopy" | "createMenuCopy" | "input" | "previewSeq" | "disposed"
        >(this, {
            previewMenuCopy: false,
            createMenuCopy: false,
            input: false,
            previewSeq: false,
            disposed: false
        });
    }

    toVm(languages: CreateCopyLanguages): CreateCopyVm {
        const canPublish = this.input.canPublish;
        const languageOptions = languages.options;
        const label = this.languageLabel(languageOptions);
        return {
            languageOptions,
            language: this.language,
            noLanguages: !languages.loading && !languages.failed && languageOptions.length === 0,
            languagesLoading: languages.loading,
            languagesError: languages.failed ? LANGUAGES_FAILED : null,
            syncMode: this.syncMode,
            syncModeOptions: SYNC_MODE_OPTIONS.map(option => ({
                value: option.value,
                label: option.label,
                description: option.description,
                disabled: option.publishing && !canPublish
            })),
            syncModeNote: canPublish ? null : SHARED_REASONS.publishingNotAllowed,
            preflight: this.preflight(label),
            preflightLoading: this.previewLoading,
            languageError: this.languageTaken ? `${label} already has a copy.` : null,
            creating: this.creating,
            error: this.error,
            canSubmit:
                this.language !== null &&
                languageOptions.length > 0 &&
                !this.languageTaken &&
                !this.creating
        };
    }

    setLanguage(language: string): void {
        this.language = language;
        this.preview = null;
        this.languageTaken = false;
        this.error = null;
        void this.loadPreview(language);
    }

    setSyncMode(syncMode: SyncMode): void {
        const option = SYNC_MODE_OPTIONS.find(item => item.value === syncMode);
        if (!option || (option.publishing && !this.input.canPublish)) {
            return;
        }
        this.syncMode = syncMode;
    }

    /** The new copy's menu id; null when it failed or nothing could be sent. */
    async submit(): Promise<string | null> {
        const language = this.language;
        if (language === null || this.languageTaken || this.creating) {
            return null;
        }
        this.creating = true;
        this.error = null;
        const result = await this.createMenuCopy.execute({
            menuId: this.input.rootMenuId,
            language,
            syncMode: this.syncMode
        });
        if (result.isFail()) {
            const error = result.error;
            runInAction(() => {
                this.creating = false;
                if (error.is("NavigationMenus/Menu/LanguageTaken")) {
                    this.languageTaken = true;
                    return;
                }
                if (error.is(DUPLICATING_CODE)) {
                    this.error = SHARED_REASONS.duplicating;
                    return;
                }
                this.error = error.message;
            });
            return null;
        }
        runInAction(() => {
            this.creating = false;
        });
        return result.value.menu.menuId;
    }

    /** The dialog closed: answers still running change nothing. */
    dispose(): void {
        this.disposed = true;
    }

    private async loadPreview(language: string): Promise<void> {
        const seq = ++this.previewSeq;
        this.previewLoading = true;
        const result = await this.previewMenuCopy.execute(this.input.rootMenuId, language);
        if (this.disposed || seq !== this.previewSeq) {
            return;
        }
        runInAction(() => {
            this.previewLoading = false;
            if (result.isFail()) {
                this.error = result.error.message;
                return;
            }
            this.preview = result.value;
            this.languageTaken = result.value.languageTaken;
        });
    }

    private languageLabel(languageOptions: MenuLanguageOption[]): string {
        const language = this.language;
        return languageOptions.find(option => option.code === language)?.label ?? language ?? "";
    }

    // Placeholder wording (Decision 7).
    private preflight(label: string): string | null {
        const preview = this.preview;
        if (!preview || preview.languageTaken) {
            return null;
        }
        const mapped = `${preview.mapped} of ${preview.nodes} nodes have a target in ${label}.`;
        if (preview.missingTranslation === 0) {
            return mapped;
        }
        return `${mapped} ${preview.missingTranslation} will be marked as missing a translation.`;
    }
}
