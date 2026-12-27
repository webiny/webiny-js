import type { Processor } from "~/domain/pipeline/abstractions/Processor.js";
import type { Pipeline } from "~/domain/pipeline/Pipeline.js";
import { RunStats } from "~/domain/pipeline/RunStats.js";
import { Commands } from "~/domain/transform/commands/Commands.js";

/* Keeps commands per processor: pipelines of one scan can write to different storages. */
export class Batch {
    public readonly stats = RunStats.create();
    private readonly commands = new Map<Processor.Interface<any, any>, Commands>();
    private readonly emittedKeys = new Map<Pipeline<any, any, any>, Set<string>>();

    public add(pipeline: Pipeline<any, any, any>, commands: Commands): void {
        const keys = this.emittedKeys.get(pipeline) ?? new Set<string>();
        this.emittedKeys.set(pipeline, keys);

        for (const command of commands.all()) {
            keys.add(command.key);
            for (const processor of pipeline.processors) {
                this.commandsOf(processor).add(command);
            }
        }
    }

    public commandsOf(processor: Processor.Interface<any, any>): Commands {
        let commands = this.commands.get(processor);
        if (!commands) {
            commands = new Commands();
            this.commands.set(processor, commands);
        }
        return commands;
    }

    /* The keys that no processor of the pipeline that emitted them has claimed. */
    public unclaimedKeys(): string[] {
        const unclaimed = new Set<string>();
        for (const [pipeline, keys] of this.emittedKeys) {
            for (const key of keys) {
                const isUnclaimed = pipeline.processors.every(processor =>
                    this.commandsOf(processor).unclaimedKeys().includes(key)
                );
                if (isUnclaimed) {
                    unclaimed.add(key);
                }
            }
        }
        return Array.from(unclaimed);
    }
}
