import { makeAutoObservable } from "mobx";
import { computed } from "mobx";
import { runInAction } from "mobx";
import type { Result } from "@webiny/feature/admin";
import { CreateExperimentUseCase } from "~/features/experiments/index.js";
import { CreateVariantUseCase } from "~/features/experiments/index.js";
import { DeleteExperimentUseCase } from "~/features/experiments/index.js";
import { DeleteVariantUseCase } from "~/features/experiments/index.js";
import { GetVariantUseCase } from "~/features/experiments/index.js";
import { ListVariantsUseCase } from "~/features/experiments/index.js";
import { PauseExperimentUseCase } from "~/features/experiments/index.js";
import { ResumeExperimentUseCase } from "~/features/experiments/index.js";
import { StartExperimentUseCase } from "~/features/experiments/index.js";
import { StopExperimentUseCase } from "~/features/experiments/index.js";
import { UpdateExperimentUseCase } from "~/features/experiments/index.js";
import { UpdateVariantUseCase } from "~/features/experiments/index.js";
import type { ExperimentDto } from "~/features/experiments/index.js";
import type { UpdateExperimentInput } from "~/features/experiments/index.js";
import type { VariantContentDto } from "~/features/experiments/index.js";
import type { VariantDto } from "~/features/experiments/index.js";
import type { NewExperimentPayload } from "../ExperimentForm/abstractions/ExperimentFormPresenter.js";
import { ExperimentsEditorPresenter as Abstraction } from "./abstractions/ExperimentsEditorPresenter.js";
import { type IExperimentsEditorPresenter } from "./abstractions/ExperimentsEditorPresenter.js";
import { type IExperimentsEditorViewModel } from "./abstractions/ExperimentsEditorPresenter.js";
import { type SwitcherItem } from "./abstractions/ExperimentsEditorPresenter.js";
import { type VariantOption } from "./abstractions/ExperimentsEditorPresenter.js";
import { ExperimentsEditorDataSource } from "./abstractions/ExperimentsEditorDataSource.js";
import { bucketColor } from "../shared/variantColors.js";

/**
 * The presenter's actions reject on failure (their callers catch and report), so a failed `Result`
 * rejects with its error.
 */
const valueOrThrow = <T, E>(result: Result<T, E>): T => {
    if (result.isFail()) {
        throw result.error;
    }
    return result.value;
};

class ExperimentsEditorPresenterImpl implements IExperimentsEditorPresenter {
    // Revision id of the page being edited (e.g. "<entryId>#0001"); the baseline for its experiments.
    private baselineRevisionId = "";
    private pageEntryId = "";
    private experiments: ExperimentDto[] = [];
    private selectedExperimentId: string | null = null;
    // Currently edited bucket: `null` = control, otherwise a variant entry id.
    private selectedVariantId: string | null = null;
    private variants: VariantDto[] = [];
    private paused = false;
    private drawerOpen = false;
    private editTarget: ExperimentDto | null = null;
    // Guards async variant/paused loads against out-of-order responses when the selection changes.
    private loadToken = 0;

    constructor(
        private readonly dataSource: ExperimentsEditorDataSource.Interface,
        private readonly pauseExperimentUseCase: PauseExperimentUseCase.Interface,
        private readonly resumeExperimentUseCase: ResumeExperimentUseCase.Interface,
        private readonly startExperimentUseCase: StartExperimentUseCase.Interface,
        private readonly stopExperimentUseCase: StopExperimentUseCase.Interface,
        private readonly createExperimentUseCase: CreateExperimentUseCase.Interface,
        private readonly updateExperimentUseCase: UpdateExperimentUseCase.Interface,
        private readonly deleteExperimentUseCase: DeleteExperimentUseCase.Interface,
        private readonly listVariantsUseCase: ListVariantsUseCase.Interface,
        private readonly getVariantUseCase: GetVariantUseCase.Interface,
        private readonly createVariantUseCase: CreateVariantUseCase.Interface,
        private readonly updateVariantUseCase: UpdateVariantUseCase.Interface,
        private readonly deleteVariantUseCase: DeleteVariantUseCase.Interface
    ) {
        makeAutoObservable(this, { vm: computed });
    }

    private get selectedExperiment(): ExperimentDto | null {
        return (
            this.experiments.find(experiment => experiment.id === this.selectedExperimentId) ?? null
        );
    }

    private get selectedVariant(): VariantDto | null {
        return this.variants.find(variant => variant.entryId === this.selectedVariantId) ?? null;
    }

    private get variantOptions(): VariantOption[] {
        const split = this.selectedExperiment?.trafficSplit ?? { control: 0, variants: {} };
        return [
            {
                id: null,
                name: "Control",
                weight: split.control ?? 0,
                isControl: true,
                color: bucketColor(true, 0)
            },
            ...this.variants.map((variant, index) => ({
                id: variant.entryId,
                name: variant.name,
                weight: split.variants?.[variant.entryId] ?? 0,
                isControl: false,
                color: bucketColor(false, index)
            }))
        ];
    }

    private get currentBucket(): VariantOption | null {
        const options = this.variantOptions;
        return options.find(option => option.id === this.selectedVariantId) ?? options[0] ?? null;
    }

    private get runningExperiment(): ExperimentDto | null {
        return this.experiments.find(experiment => experiment.status === "running") ?? null;
    }

    private get switcherItems(): SwitcherItem[] {
        return this.experiments.map((experiment): SwitcherItem => ({
            id: experiment.id,
            name: experiment.name,
            status: experiment.status === "running" ? "active" : "inactive"
        }));
    }

    get vm(): IExperimentsEditorViewModel {
        return {
            baselineRevisionId: this.baselineRevisionId,
            pageEntryId: this.pageEntryId,
            experiments: this.experiments,
            selectedExperimentId: this.selectedExperimentId,
            selectedExperiment: this.selectedExperiment,
            selectedVariantId: this.selectedVariantId,
            selectedVariant: this.selectedVariant,
            variantOptions: this.variantOptions,
            currentBucket: this.currentBucket,
            runningExperiment: this.runningExperiment,
            switcherItems: this.switcherItems,
            paused: this.paused,
            drawerOpen: this.drawerOpen,
            editTarget: this.editTarget
        };
    }

    init(pageRevisionId: string): void {
        this.baselineRevisionId = pageRevisionId;
        this.pageEntryId = pageRevisionId.split("#")[0];
        this.reload();
    }

    async reload(): Promise<void> {
        const list = await this.dataSource.listExperiments(this.pageEntryId);
        runInAction(() => {
            this.experiments = list;
            // Drop the selection if the experiment no longer exists.
            if (
                this.selectedExperimentId &&
                !list.some(experiment => experiment.id === this.selectedExperimentId)
            ) {
                this.selectedExperimentId = null;
            }
        });
    }

    selectExperiment(id: string | null): void {
        this.selectedExperimentId = id;
        // Reset the edited bucket to the control whenever the experiment changes.
        this.selectedVariantId = null;
        this.loadSelectedExperiment();
    }

    selectVariant(variantId: string | null): void {
        this.selectedVariantId = variantId;
    }

    /**
     * On the published (read-only) view, surface the running experiment and keep it selected so the
     * preview toolbar tracks it. Mirrors the old read-only auto-select effect.
     */
    syncReadOnlySelection(isReadOnly: boolean): void {
        if (!isReadOnly) {
            return;
        }
        const running =
            this.experiments.find(experiment => experiment.status === "running") ?? null;
        if (running && this.selectedExperimentId !== running.id) {
            this.selectExperiment(running.id);
        }
    }

    openManage(): void {
        this.editTarget = null;
        this.drawerOpen = true;
    }

    editExperiment(experiment: ExperimentDto): void {
        this.editTarget = experiment;
        this.drawerOpen = true;
    }

    closeDrawer(): void {
        this.drawerOpen = false;
    }

    /**
     * Load the variants and kill-switch state for the currently selected experiment. A load token
     * guards against a stale response overwriting a newer selection.
     */
    private loadSelectedExperiment(): void {
        const token = ++this.loadToken;
        const experimentId = this.selectedExperimentId;

        if (!experimentId) {
            this.variants = [];
            this.paused = false;
            return;
        }

        this.dataSource.listVariants(experimentId).then(list => {
            if (token === this.loadToken) {
                runInAction(() => {
                    this.variants = list;
                });
            }
        });

        // Load the kill-switch state only for a running experiment (keyed on its entryId).
        const experiment = this.experiments.find(item => item.id === experimentId) ?? null;
        if (experiment && experiment.status === "running") {
            this.dataSource.getExperimentPaused(experiment.entryId).then(value => {
                if (token === this.loadToken) {
                    runInAction(() => {
                        this.paused = value;
                    });
                }
            });
        } else {
            this.paused = false;
        }
    }

    async pause(): Promise<void> {
        const experiment = this.selectedExperiment;
        if (!experiment) {
            return;
        }
        valueOrThrow(await this.pauseExperimentUseCase.execute(experiment.entryId));
        runInAction(() => {
            this.paused = true;
        });
    }

    async resume(): Promise<void> {
        const experiment = this.selectedExperiment;
        if (!experiment) {
            return;
        }
        valueOrThrow(await this.resumeExperimentUseCase.execute(experiment.entryId));
        runInAction(() => {
            this.paused = false;
        });
    }

    /**
     * Activate an experiment. Only one experiment can run on a page at a time, so any other running
     * experiment (from the same page) is stopped first.
     */
    async activate(experimentId: string): Promise<ExperimentDto> {
        const active = this.experiments.find(
            experiment => experiment.status === "running" && experiment.id !== experimentId
        );
        if (active) {
            valueOrThrow(await this.stopExperimentUseCase.execute(active.id));
        }
        return valueOrThrow(await this.startExperimentUseCase.execute(experimentId));
    }

    async deactivate(experimentId: string): Promise<ExperimentDto> {
        return valueOrThrow(await this.stopExperimentUseCase.execute(experimentId));
    }

    /**
     * Persist a new experiment: create the experiment, then each variant (whose content the API
     * copies from the baseline) marked ready, then write the traffic split now that we have the
     * variant ids. The experiment key is carried in the analytics config.
     */
    async createExperiment(payload: NewExperimentPayload): Promise<ExperimentDto> {
        const experiment = valueOrThrow(
            await this.createExperimentUseCase.execute({
                pageEntryId: this.pageEntryId,
                baselineRevisionId: this.baselineRevisionId,
                name: payload.name,
                targeting: { trafficPercentage: 100 },
                analytics: { provider: "posthog", experimentKey: payload.key },
                trafficSplit: { control: payload.control.weight, variants: {} }
            })
        );

        const variantSplit: Record<string, number> = {};
        for (const variant of payload.variants) {
            const created = valueOrThrow(
                await this.createVariantUseCase.execute({
                    experimentId: experiment.id,
                    name: variant.name
                })
            );
            valueOrThrow(await this.updateVariantUseCase.execute(created.id, { status: "ready" }));
            variantSplit[created.entryId] = variant.weight;
        }

        return valueOrThrow(
            await this.updateExperimentUseCase.execute(experiment.id, {
                trafficSplit: { control: payload.control.weight, variants: variantSplit }
            })
        );
    }

    async updateExperiment(id: string, input: UpdateExperimentInput): Promise<ExperimentDto> {
        return valueOrThrow(await this.updateExperimentUseCase.execute(id, input));
    }

    /** Delete an experiment along with its variants. */
    async deleteExperiment(experimentId: string): Promise<boolean> {
        // Variants that can't be listed or deleted don't stop the experiment from being deleted.
        const listed = await this.listVariantsUseCase.execute(experimentId);
        const variants = listed.isOk() ? listed.value : [];
        for (const variant of variants) {
            await this.deleteVariantUseCase.execute(variant.id);
        }
        return valueOrThrow(await this.deleteExperimentUseCase.execute(experimentId));
    }

    /** `null` when there is no such variant. */
    async getVariant(id: string): Promise<VariantContentDto | null> {
        const result = await this.getVariantUseCase.execute(id);
        if (result.isFail()) {
            if (result.error.is("WebsiteBuilder/Variant/NotFound")) {
                return null;
            }
            throw result.error;
        }
        return result.value;
    }

    async saveVariant(revisionId: string, doc: Record<string, any>): Promise<VariantDto> {
        return valueOrThrow(await this.updateVariantUseCase.execute(revisionId, doc));
    }
}

export const ExperimentsEditorPresenter = Abstraction.createImplementation({
    implementation: ExperimentsEditorPresenterImpl,
    dependencies: [
        ExperimentsEditorDataSource,
        PauseExperimentUseCase,
        ResumeExperimentUseCase,
        StartExperimentUseCase,
        StopExperimentUseCase,
        CreateExperimentUseCase,
        UpdateExperimentUseCase,
        DeleteExperimentUseCase,
        ListVariantsUseCase,
        GetVariantUseCase,
        CreateVariantUseCase,
        UpdateVariantUseCase,
        DeleteVariantUseCase
    ]
});
