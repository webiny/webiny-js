import type { Hook } from "~/domain/pipeline/abstractions/Hook.js";
import type { Processor } from "~/domain/pipeline/abstractions/Processor.js";
import type { Scanner } from "~/domain/pipeline/abstractions/Scanner.js";
import type { Pipeline } from "~/domain/pipeline/Pipeline.js";

/* Joins the pipelines' names into the id, so no name can contain it. */
const NAME_SEPARATOR = "+";

export class MergeGroup {
    private readonly pipelines: Pipeline<any, any, any>[] = [];

    public constructor(public readonly scanner: Scanner.Interface) {}

    /* From the pipelines' names: a bundler can rename the scanner's class. */
    public get id(): string {
        return this.pipelines.map(pipeline => pipeline.name).join(NAME_SEPARATOR);
    }

    public get processors(): Processor.Interface<any, any>[] {
        const processors = this.pipelines.flatMap(pipeline => pipeline.processors);
        return Array.from(new Set(processors));
    }

    public get beforeHooks(): Hook.BeforeInterface[] {
        const hooks = this.pipelines.flatMap(pipeline => pipeline.beforeHooks);
        return Array.from(new Set(hooks));
    }

    public get afterHooks(): Hook.Interface[] {
        const hooks = this.pipelines.flatMap(pipeline => pipeline.afterHooks);
        return Array.from(new Set(hooks)).reverse();
    }

    public add(pipeline: Pipeline<any, any, any>): void {
        if (pipeline.name.includes(NAME_SEPARATOR)) {
            throw new Error(
                `PipelineRunner: pipeline name "${pipeline.name}" can't contain "${NAME_SEPARATOR}".`
            );
        }
        this.pipelines.push(pipeline);
    }

    public async findPipeline(record: unknown): Promise<Pipeline<any, any, any> | undefined> {
        for (const pipeline of this.pipelines) {
            if (await pipeline.accepts(record)) {
                return pipeline;
            }
        }
        return undefined;
    }

    public assertCanSavePlace(): void {
        if (!this.scanner.cursorAfter) {
            throw new Error(
                `PipelineRunner: the scanner of "${this.id}" has no \`cursorAfter\`, so a run of it can't save its place.`
            );
        }
    }
}
