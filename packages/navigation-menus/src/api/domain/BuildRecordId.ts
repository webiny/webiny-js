import type { NavigationMenuBuildKey } from "./NavigationMenuBuild.js";
import { Sha256Hash } from "./Sha256Hash.js";

/** The storage id of a menu build: `b-` plus 32 hex characters of SHA-256 of `slug + "\n" + (language ?? "")`. */
export class BuildRecordId {
    private constructor(private readonly id: string) {}

    static from(key: NavigationMenuBuildKey): BuildRecordId {
        const hash = Sha256Hash.fromText(`${key.slug}\n${key.language ?? ""}`);
        return new BuildRecordId(`b-${hash.prefix(32)}`);
    }

    toString(): string {
        return this.id;
    }
}
