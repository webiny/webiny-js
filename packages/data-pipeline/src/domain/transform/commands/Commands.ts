import type { Command } from "./Command.js";

export class Commands {
    private readonly buckets = new Map<string, Command[]>();
    private readonly seen = new Map<string, Set<string>>();
    private readonly claimedKeys = new Set<string>();

    public add(command: Command): void {
        if (command.dedupKey !== undefined) {
            let seenForKey = this.seen.get(command.key);
            if (!seenForKey) {
                seenForKey = new Set();
                this.seen.set(command.key, seenForKey);
            }
            if (seenForKey.has(command.dedupKey)) {
                return;
            }
            seenForKey.add(command.dedupKey);
        }

        let bucket = this.buckets.get(command.key);
        if (!bucket) {
            bucket = [];
            this.buckets.set(command.key, bucket);
        }
        bucket.push(command);
    }

    public get<TCommand extends Command = Command>(key: string): TCommand[] {
        this.claimedKeys.add(key);
        return (this.buckets.get(key) ?? []) as TCommand[];
    }

    public all(): Command[] {
        return Array.from(this.buckets.values()).flat();
    }

    public size(): number {
        return this.all().length;
    }

    public keys(): string[] {
        return Array.from(this.buckets.keys());
    }

    public unclaimedKeys(): string[] {
        return this.keys().filter(key => !this.claimedKeys.has(key));
    }
}
