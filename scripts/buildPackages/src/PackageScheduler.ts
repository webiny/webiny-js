export interface PackageSchedulerParams {
    /** The packages to build, dependencies first. */
    packages: string[];
    /** Direct workspace dependencies of every package in the repo. */
    dependencies: Record<string, string[]>;
    concurrency: number;
    /** Resolves when the package is done. `onBuilt` lets its dependents start earlier. */
    build: (name: string, onBuilt: () => void) => Promise<void>;
}

/**
 * Starts each package as soon as the packages it depends on are built. When more packages
 * are ready than can run, the one with the longest chain of dependents goes first.
 *
 * After a failure no new package starts. `run` returns the packages that never started.
 */
export class PackageScheduler {
    private readonly params: PackageSchedulerParams;
    private readonly waitsFor = new Map<string, Set<string>>();
    private readonly chainLength = new Map<string, number>();

    constructor(params: PackageSchedulerParams) {
        this.params = params;
        this.collectDependencies();
        this.collectChainLengths();
    }

    async run(): Promise<string[]> {
        const waiting = new Set(this.params.packages);
        const built = new Set<string>();
        let running = 0;
        let failed = false;

        await new Promise<void>(resolve => {
            const startReady = () => {
                while (!failed && running < this.params.concurrency) {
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
                } catch {
                    failed = true;
                }

                running--;
                startReady();
            };

            startReady();
        });

        return [...waiting];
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

    /**
     * Follows dependencies through packages that are not part of this build. A dependency
     * that comes later in the order is ignored, because only a dependency cycle causes that.
     */
    private collectDependencies() {
        const position = new Map(this.params.packages.map((name, index) => [name, index]));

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

                if (dependencyIndex < index) {
                    found.add(dependency);
                }
            }

            this.waitsFor.set(name, found);
        }
    }

    private collectChainLengths() {
        for (const name of this.params.packages) {
            this.chainLength.set(name, 1);
        }

        for (const name of this.params.packages.toReversed()) {
            const length = this.chainLength.get(name)! + 1;
            for (const dependency of this.waitsFor.get(name)!) {
                const current = this.chainLength.get(dependency)!;
                this.chainLength.set(dependency, Math.max(current, length));
            }
        }
    }
}
