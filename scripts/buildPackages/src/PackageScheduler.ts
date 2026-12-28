export interface PackageSchedulerParams {
    buildOrder: string[];
    dependencies: Record<string, string[]>;
    concurrency: number;
    build: (name: string, onBuilt: () => void) => Promise<void>;
}

export interface PackageFailure {
    name: string;
    error: Error;
}

export interface PackageSchedulerResult {
    failures: PackageFailure[];
    skipped: string[];
}

export class PackageScheduler {
    private readonly params: PackageSchedulerParams;
    private readonly waitsFor = new Map<string, Set<string>>();
    private readonly chainLength = new Map<string, number>();

    constructor(params: PackageSchedulerParams) {
        this.params = params;
        this.collectDependencies();
        this.collectChainLengths();
    }

    async run(): Promise<PackageSchedulerResult> {
        const waiting = new Set(this.params.buildOrder);
        const built = new Set<string>();
        let running = 0;
        const failures: PackageFailure[] = [];

        await new Promise<void>(resolve => {
            const startReady = () => {
                while (!failures.length && running < this.params.concurrency) {
                    const name = this.findNext(waiting, built);
                    if (!name) {
                        break;
                    }

                    waiting.delete(name);
                    running++;
                    void start(name);
                }

                if (running === 0) {
                    resolve();
                }
            };

            const start = async (name: string) => {
                const onBuilt = () => {
                    built.add(name);
                    startReady();
                };

                try {
                    await this.params.build(name, onBuilt);
                    built.add(name);
                } catch (err) {
                    const error = err as Error;
                    failures.push({ name, error });
                }

                running--;
                startReady();
            };

            startReady();
        });

        return { failures, skipped: [...waiting] };
    }

    private findNext(waiting: Set<string>, built: Set<string>): string | undefined {
        let next: string | undefined;

        for (const name of waiting) {
            const isReady = this.waitsFor.get(name)!.isSubsetOf(built);
            if (!isReady) {
                continue;
            }

            if (!next || this.chainLength.get(name)! > this.chainLength.get(next)!) {
                next = name;
            }
        }

        return next;
    }

    private collectDependencies() {
        const position = new Map<string, number>();
        for (const [index, name] of this.params.buildOrder.entries()) {
            position.set(name, index);
        }

        for (const [name, index] of position) {
            const found = new Set<string>();
            const visited = new Set<string>();
            const queue = [...(this.params.dependencies[name] || [])];

            while (queue.length) {
                const dependency = queue.pop()!;
                if (visited.has(dependency)) {
                    continue;
                }
                visited.add(dependency);

                const dependencyIndex = position.get(dependency);
                if (dependencyIndex === undefined) {
                    queue.push(...(this.params.dependencies[dependency] || []));
                    continue;
                }

                // A dependency that comes later in the order is part of a dependency cycle.
                if (dependencyIndex < index) {
                    found.add(dependency);
                }
            }

            this.waitsFor.set(name, found);
        }
    }

    private collectChainLengths() {
        for (const name of this.params.buildOrder) {
            this.chainLength.set(name, 1);
        }

        for (const name of this.params.buildOrder.toReversed()) {
            const length = this.chainLength.get(name)! + 1;
            for (const dependency of this.waitsFor.get(name)!) {
                const current = this.chainLength.get(dependency)!;
                const longest = Math.max(current, length);
                this.chainLength.set(dependency, longest);
            }
        }
    }
}
