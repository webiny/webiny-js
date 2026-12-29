export interface FolderLoop {
    /* Every folder in it. */
    ids: string[];
    /* The ones that have to stay where they are, so that there is no loop. */
    refusedIds: string[];
}

/* The folder that each one is in, by id. `null` for one that isn't in any. */
export type FolderParents = Map<string, string | null>;

/*
 * Folders that are about to be stored, and where the storage has folders now. Each side has a tree, but
 * together they can have folders that are inside each other: when one side moved the first folder into
 * the second one, and the other side the second into the first.
 */
export class FolderMoves {
    private constructor(
        private readonly moves: FolderParents,
        private readonly current: FolderParents
    ) {}

    /* `current` has at least the moved folders, the ones they go to, and all folders above those. */
    static from(moves: FolderParents, current: FolderParents): FolderMoves {
        return new FolderMoves(moves, current);
    }

    findLoops(): FolderLoop[] {
        const loops: FolderLoop[] = [];
        const visited = new Set<string>();
        for (const start of this.moves.keys()) {
            const path: string[] = [];
            let id: string | null = start;
            while (id !== null && !visited.has(id)) {
                visited.add(id);
                path.push(id);
                id = this.getParentId(id);
            }
            // It came back to this path, and not to one that was followed before.
            const first = id === null ? -1 : path.indexOf(id);
            if (first !== -1) {
                const ids = path.slice(first);
                loops.push({ ids, refusedIds: this.pickRefused(ids) });
            }
        }
        return loops;
    }

    private getParentId(id: string): string | null {
        return (this.moves.has(id) ? this.moves.get(id) : this.current.get(id)) ?? null;
    }

    /*
     * A new folder has no other place to stay in, and what is in it would go with it. It's only refused
     * when all of them are new: they were moved between two reads.
     */
    private pickRefused(ids: string[]): string[] {
        const stored = ids.filter(id => this.moves.has(id));
        const moved = stored.filter(id => {
            return this.current.has(id) && this.current.get(id) !== this.moves.get(id);
        });
        return moved.length > 0 ? moved : stored.filter(id => !this.current.has(id));
    }
}
