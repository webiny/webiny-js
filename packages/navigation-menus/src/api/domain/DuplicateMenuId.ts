import { Sha256Hash } from "./Sha256Hash.js";

/** A stable menu id for the copy of a menu made in a new group, so a retry reuses it. */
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
