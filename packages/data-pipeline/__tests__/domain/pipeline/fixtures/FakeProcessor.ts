import type { BaseTransformContext } from "~/index.js";
import type { Commands } from "~/index.js";
import { Processor } from "~/index.js";
import { PutRecord } from "~/index.js";
import type { FakeContext } from "./types.js";
import type { FakeRecord } from "./types.js";
import type { FakeSlice } from "./types.js";

export class FakeProcessor implements Processor.Interface<
    BaseTransformContext.Interface<FakeRecord>,
    FakeSlice
> {
    public executed: Commands[] = [];
    public afterShardCalls: Processor.AfterShardContext[] = [];

    public extendContext(base: BaseTransformContext.Interface<FakeRecord>): FakeSlice {
        const emitted: string[] = [];
        return {
            emitted,
            emit(value) {
                emitted.push(value);
            },
            putRecord(record) {
                base.addCommand(PutRecord.create({ table: "target-table", record }));
            }
        };
    }

    public onEnd(ctx: FakeContext): void {
        ctx.putRecord({ ...ctx.record });
    }

    public async execute(commands: Commands): Promise<void> {
        commands.get(PutRecord.key);
        this.executed.push(commands);
    }

    public afterShard(ctx: Processor.AfterShardContext): void {
        this.afterShardCalls.push(ctx);
    }

    public get writtenIds(): unknown[] {
        return this.executed.flatMap(commands => {
            return commands.get<PutRecord>(PutRecord.key).map(command => command.record.id);
        });
    }
}

export const FakeProcessorImplementation = Processor.createImplementation({
    implementation: FakeProcessor,
    dependencies: []
});
