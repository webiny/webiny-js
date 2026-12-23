import { Sha256Hash } from "./Sha256Hash.js";

// Stable, so a retry reuses the id.
export class DuplicateMenuId {
    private constructor(private readonly id: string) {}

    static from(oldMenuId: string, newGroupId: string): DuplicateMenuId {
        const hash = Sha256Hash.fromText(`${oldMenuId}\n${newGroupId}`);
        return new DuplicateMenuId(hash.prefix(24));
    }

    toString(): string {
        return this.id;
    }
}
