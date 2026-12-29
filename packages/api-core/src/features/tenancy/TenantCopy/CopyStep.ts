import { Filter } from "@webiny/data-pipeline";
import { PipelineBuilder } from "@webiny/data-pipeline";
import type { BaseTransformContext } from "@webiny/data-pipeline";
import type { Hook } from "@webiny/data-pipeline";
import type { Pipeline } from "@webiny/data-pipeline";
import type { CopySource } from "./CopySource.js";
import type { CopyTarget } from "./CopyTarget.js";
import { NeededRecords } from "./NeededRecords.js";
import { TenantDataProcessor } from "./TenantDataProcessor.js";
import { TenantDataScanner } from "./TenantDataScanner.js";
import { TenantCopyProgress } from "~/domain/tenancy/TenantCopyProgress.js";
import type { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";
import type { TenantDataPageSize } from "~/domain/tenancy/TenantDataPageSize.js";
import type { TenantDataRecord } from "~/domain/tenancy/TenantDataRecord.js";

type CopyPipeline = Pipeline<
    TenantDataRecord,
    BaseTransformContext.Interface<TenantDataRecord>,
    string
>;

/* Copies one kind of data. */
export class CopyStep {
    public constructor(
        private readonly kind: TenantDataKind,
        private readonly source: CopySource,
        private readonly target: CopyTarget
    ) {}

    /* They share a scanner, so the kind is read once. `before` runs before the kind is read. */
    public createPipelines(
        pageSize: TenantDataPageSize,
        before: Hook.BeforeInterface[]
    ): CopyPipeline[] {
        const { kind, target } = this;
        const scanner = new TenantDataScanner(kind, this.source, pageSize);
        const needed = new NeededRecords(kind, this.source, target);

        const copied = new PipelineBuilder<
            TenantDataRecord,
            BaseTransformContext.Interface<TenantDataRecord>,
            string
        >({
            name: kind.id,
            scanner,
            processors: [new TenantDataProcessor(kind, target, needed)]
        })
            .filter(Filter.create(record => !record.skipped))
            .afterExecuteCommands({ run: () => target.rebuildDerivedFrom(kind) });
        before.forEach(hook => copied.beforeExecuteCommands(hook));

        const skipped = new PipelineBuilder<
            TenantDataRecord,
            BaseTransformContext.Interface<TenantDataRecord>,
            string
        >({ name: TenantCopyProgress.pipelineOfSkipped(kind.id), scanner, processors: [] })
            .filter(Filter.create(record => record.skipped))
            .blackhole();

        return [copied.build(), skipped.build()];
    }
}
