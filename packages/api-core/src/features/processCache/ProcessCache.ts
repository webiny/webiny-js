export interface LoadedValue<T> {
    value: T;
    // When (ms) the value stops being reused. One already in the past isn't kept at all.
    expiresAt: number;
    // The load got nothing, and `value` stands in for it. It never replaces a value another load got.
    failed?: boolean;
}

interface KeptValue<T> extends LoadedValue<T> {
    // Counts up with every load started and every value set: the higher one is newer.
    order: number;
}

export interface ProcessCacheLoadParams<T> {
    key: string;
    // Who shares unfinished work (`KernelInstance`). None: everyone in the process who names none.
    owner: object | undefined;
    load: () => Promise<LoadedValue<T>>;
}

const PROCESS = {};

/*
 * A cache for the life of the process. Finished values are shared by the whole process. Unfinished
 * work is shared only within its owner: when an owner is destroyed mid-load its promise never
 * settles, so nobody else may wait on it. Work that threw isn't kept, and abandoned work goes with
 * its owner.
 *
 * So two owners can load one key at the same time. A value that was loaded wins over one that
 * `failed`, and then the load that started later wins, whichever of them ends last.
 */
export class ProcessCache<T> {
    private readonly values = new Map<string, KeptValue<T>>();
    private running = new WeakMap<object, Map<string, Promise<T>>>();
    private generation = 0;
    private lastOrder = 0;

    constructor(private readonly maxEntries: number) {}

    load(params: ProcessCacheLoadParams<T>): Promise<T> {
        const { key, load, owner = PROCESS } = params;

        const kept = this.getKept(key);
        if (kept) {
            return Promise.resolve(kept.value);
        }

        const runs = this.running.get(owner) ?? new Map<string, Promise<T>>();
        this.running.set(owner, runs);

        const running = runs.get(key);
        if (running) {
            return running;
        }

        const generation = this.generation;
        const order = this.nextOrder();
        const run = load().then(
            loaded => {
                runs.delete(key);
                // What was started before a `clear()` isn't kept after it.
                if (this.generation !== generation) {
                    return loaded.value;
                }
                return this.keep(key, { ...loaded, order });
            },
            error => {
                runs.delete(key);
                throw error;
            }
        );
        runs.set(key, run);
        return run;
    }

    set(key: string, loaded: LoadedValue<T>): void {
        this.keep(key, { ...loaded, order: this.nextOrder() });
    }

    clear(): void {
        this.generation += 1;
        this.values.clear();
        this.running = new WeakMap();
    }

    private nextOrder(): number {
        this.lastOrder += 1;
        return this.lastOrder;
    }

    private getKept(key: string): KeptValue<T> | undefined {
        const kept = this.values.get(key);
        return kept && kept.expiresAt > Date.now() ? kept : undefined;
    }

    // Keeps `next` unless the value kept now is better, and returns the better one.
    private keep(key: string, next: KeptValue<T>): T {
        const kept = this.getKept(key);
        if (kept) {
            const sameOutcome = Boolean(kept.failed) === Boolean(next.failed);
            const keptIsBetter = sameOutcome ? kept.order > next.order : next.failed;
            if (keptIsBetter) {
                return kept.value;
            }
        }

        this.values.delete(key);
        if (next.expiresAt <= Date.now()) {
            return next.value;
        }
        if (this.values.size >= this.maxEntries) {
            // Maps iterate in insertion order: the first key is the oldest.
            const [oldest] = this.values.keys();
            this.values.delete(oldest);
        }
        this.values.set(key, next);
        return next.value;
    }
}
