/*
 * How many requests each object is answering, as far as this copy of the router can see. Cloudflare
 * runs several copies, and they don't know about each other.
 */
export class ObjectLoad {
    private readonly inProgress = new Map<string, number>();

    pickLeastBusy(names: string[]): string {
        const counts = names.map(name => this.get(name));
        const lowest = Math.min(...counts);
        const candidates = names.filter(name => this.get(name) === lowest);
        const index = Math.floor(Math.random() * candidates.length);
        return candidates[index];
    }

    async track<T>(name: string, work: () => Promise<T>): Promise<T> {
        this.inProgress.set(name, this.get(name) + 1);
        try {
            return await work();
        } finally {
            this.inProgress.set(name, this.get(name) - 1);
        }
    }

    private get(name: string): number {
        return this.inProgress.get(name) ?? 0;
    }
}
