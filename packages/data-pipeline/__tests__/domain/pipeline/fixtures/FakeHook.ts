import type { Hook } from "~/index.js";

export class FakeHook implements Hook.Interface {
    public readonly calls: Hook.RunParams[] = [];

    public constructor(
        private readonly label = "",
        private readonly timeline: string[] = []
    ) {}

    public async run(params: Hook.RunParams): Promise<void> {
        this.calls.push(params);
        this.timeline.push(this.label);
    }
}
