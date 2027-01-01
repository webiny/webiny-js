import { generateId } from "@webiny/utils";
import type { PipelineRunner } from "./abstractions.js";
import { Batch } from "./Batch.js";
import { PipelineCheckpointNotUsableError } from "./errors.js";
import type { MergeGroup } from "./MergeGroup.js";
import { RecordDisposition } from "~/domain/pipeline/RecordDisposition.js";
import { RunStats } from "~/domain/pipeline/RunStats.js";
import { ScannedUpTo } from "~/domain/pipeline/ScannedUpTo.js";
import { ShardPlace } from "~/domain/pipeline/ShardPlace.js";
import type { DroppedRecordLog } from "~/features/DroppedRecordLog/index.js";
import type { PipelineLogger } from "~/features/PipelineLogger/index.js";
import type { BaseTransformContextFactory } from "~/features/TransformContext/index.js";
import type { TransferredRecordLog } from "~/features/TransferredRecordLog/index.js";

const DEFAULT_FLUSH_EVERY = 500;

export interface PipelineRunServices {
    logger: PipelineLogger.Interface;
    contextFactory: BaseTransformContextFactory.Interface;
    droppedLog: DroppedRecordLog.Interface;
    transferredLog: TransferredRecordLog.Interface;
}

export class PipelineRun {
    private readonly runId: string;
    private readonly flushEvery: number;
    private readonly stats: RunStats;
    private readonly warnedKeys = new Set<string>();

    public constructor(
        private readonly services: PipelineRunServices,
        private readonly groups: MergeGroup[],
        private readonly options: PipelineRunner.RunOptions
    ) {
        this.runId = options.from?.runId ?? generateId();
        this.flushEvery = options.flushEvery ?? DEFAULT_FLUSH_EVERY;
        this.stats = RunStats.create(options.from?.stats);

        if (!Number.isInteger(this.flushEvery) || this.flushEvery < 1) {
            throw new Error("PipelineRunner: `flushEvery` must be a whole number above 0.");
        }
        if (options.afterBatch) {
            groups.forEach(group => group.assertCanSavePlace());
        }
    }

    public async execute(): Promise<PipelineRunner.RunResult> {
        const checkpoint = await this.runGroups();
        const state = checkpoint ? "stopped" : "finished";
        this.services.logger.info(`Pipeline run ${this.runId} ${state}: ${this.stats}`);

        return { checkpoint, stats: this.stats.toData() };
    }

    private async runGroups(): Promise<PipelineRunner.Checkpoint | null> {
        const firstIndex = this.getFirstGroupIndex();
        for (let index = firstIndex; index < this.groups.length; index++) {
            const saved = index === firstIndex ? this.options.from?.shard : null;
            const place = saved ? ShardPlace.fromData(saved) : null;
            const stopped = await this.runGroup(this.groups[index], place);
            if (stopped) {
                return stopped;
            }

            const next = this.groups[index + 1];
            const stoppedBeforeNext = next && (await this.savePlace(next, null));
            if (stoppedBeforeNext) {
                return stoppedBeforeNext;
            }
        }
        return null;
    }

    private getFirstGroupIndex(): number {
        const { from } = this.options;
        if (!from) {
            return 0;
        }
        const index = this.groups.findIndex(group => group.id === from.mergeGroupId);
        if (index === -1) {
            throw new PipelineCheckpointNotUsableError(
                from.mergeGroupId,
                "no such pipelines are registered"
            );
        }
        return index;
    }

    private async runGroup(
        group: MergeGroup,
        from: ShardPlace | null
    ): Promise<PipelineRunner.Checkpoint | null> {
        const hookParams = { runId: this.runId, mergeGroupId: group.id };

        if (!from) {
            for (const hook of group.beforeHooks) {
                while ((await hook.run(hookParams)) === "repeat") {
                    const stopped = await this.savePlace(group, null);
                    if (stopped) {
                        return stopped;
                    }
                }
            }
        }

        const shards = await group.scanner.listShards();
        if (from && !from.matches(shards.length)) {
            throw new PipelineCheckpointNotUsableError(
                group.id,
                `it had ${from.totalSegments} shards, and now it has ${shards.length}`
            );
        }

        let place = from ?? ShardPlace.start(shards.length);
        while (place.hasShard()) {
            const stopped = await this.runShard(group, shards[place.segment], place);
            if (stopped) {
                return stopped;
            }

            place = place.nextShard();
            const stoppedBeforeNext = place.hasShard() && (await this.savePlace(group, place));
            if (stoppedBeforeNext) {
                return stoppedBeforeNext;
            }
        }

        for (const hook of group.afterHooks) {
            await hook.run(hookParams);
        }
        return null;
    }

    private async runShard(
        group: MergeGroup,
        shard: unknown,
        from: ShardPlace
    ): Promise<PipelineRunner.Checkpoint | null> {
        const { segment, totalSegments } = from;
        const { scanner } = group;
        const shardStats = RunStats.create();
        let batch = this.createBatch();
        let hasWrittenBatch = false;

        for await (const scanned of scanner.scan(shard, from.cursor ?? undefined)) {
            const isRecord = !(scanned instanceof ScannedUpTo);
            if (isRecord) {
                batch.countRecord(scanner.sizeOf?.(scanned) ?? 0);
                await this.runRecord(group, scanned, batch);
                if (!batch.isFull()) {
                    continue;
                }
            }

            // Before a place without records, the batch can be empty, or not full.
            if (!batch.isEmpty()) {
                await this.flush(group, batch, segment);
                shardStats.addAll(batch.stats);
                batch = this.createBatch();
                hasWrittenBatch = true;
            }

            const cursor = isRecord ? (scanner.cursorAfter?.(scanned) ?? null) : scanned.cursor;
            const stopped = await this.savePlace(group, from.at(cursor));
            if (stopped) {
                return stopped;
            }
        }

        if (!hasWrittenBatch || !batch.isEmpty()) {
            await this.flush(group, batch, segment);
            shardStats.addAll(batch.stats);
        }

        for (const processor of group.processors) {
            await processor.afterShard?.({ segment, totalSegments });
        }

        this.services.logger.info(`[${group.id} shard ${from}] ${shardStats}`);
        return null;
    }

    private createBatch(): Batch {
        const { maxBatchBytes = Infinity } = this.options;
        return new Batch({ records: this.flushEvery, bytes: maxBatchBytes });
    }

    private async runRecord(group: MergeGroup, record: unknown, batch: Batch): Promise<void> {
        const { contextFactory, droppedLog, transferredLog } = this.services;

        const pipeline = await group.findPipeline(record);
        if (!pipeline) {
            this.reportUnmatched(group, record, batch);
            return;
        }

        const { ctx, commands } = contextFactory.create<unknown>({ record });

        for (const processor of pipeline.processors) {
            const slice: Record<string, unknown> = processor.extendContext?.(ctx) ?? {};
            const taken = Object.keys(slice).find(key => key in ctx);
            if (taken) {
                throw new Error(
                    `PipelineRunner: two processors of "${pipeline.name}" add "${taken}" to the context.`
                );
            }
            // `replace()` changes this object, so it must stay the one the transformers get.
            Object.assign(ctx, slice);
        }
        for (const transformer of pipeline.transformerFns) {
            await transformer(ctx);
        }
        for (const processor of pipeline.processors) {
            await processor.onEnd?.(ctx);
        }

        if (pipeline.isBlackhole || ctx.isBlackholed) {
            batch.stats.addBlackholed(pipeline.name);
            droppedLog.add(record, new RecordDisposition.Blackholed(pipeline.name));
            return;
        }

        batch.add(pipeline, commands);
        batch.stats.addTransferred(pipeline.name);
        transferredLog.add(record, pipeline.name);
    }

    private reportUnmatched(group: MergeGroup, record: unknown, batch: Batch): void {
        const info = group.scanner.describe?.(record) ?? { type: "unknown", id: "unknown" };
        batch.stats.addUnmatched(info.type);
        this.services.logger.warn(`Unmatched record in "${group.id}": ${info.type} ${info.id}`);
        this.services.droppedLog.add(record, new RecordDisposition.Unmatched(info.type));
    }

    private async flush(group: MergeGroup, batch: Batch, segment: number): Promise<void> {
        for (const processor of group.processors) {
            await processor.execute(batch.commandsOf(processor));
        }
        this.warnUnclaimedKeys(batch);
        await this.services.droppedLog.flush(segment);
        await this.services.transferredLog.flush(segment);
        this.stats.addAll(batch.stats);
    }

    private warnUnclaimedKeys(batch: Batch): void {
        for (const key of batch.unclaimedKeys()) {
            if (this.warnedKeys.has(key)) {
                continue;
            }
            this.warnedKeys.add(key);
            this.services.logger.warn(
                `PipelineRunner: command key "${key}" was emitted but no processor claimed it.`
            );
        }
    }

    /* Returns the place if the run must stop there. */
    private async savePlace(
        group: MergeGroup,
        place: ShardPlace | null
    ): Promise<PipelineRunner.Checkpoint | null> {
        if (!this.options.afterBatch) {
            return null;
        }
        const checkpoint: PipelineRunner.Checkpoint = {
            runId: this.runId,
            mergeGroupId: group.id,
            shard: place?.toData() ?? null,
            stats: this.stats.toData()
        };
        const decision = await this.options.afterBatch(checkpoint);
        return decision === "stop" ? checkpoint : null;
    }
}
