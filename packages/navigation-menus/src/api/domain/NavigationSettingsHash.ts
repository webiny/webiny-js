import type { NavigationSettings } from "./NavigationSettings.js";
import { Sha256Hash } from "./Sha256Hash.js";

/** SHA-256 of the stable JSON of the whole stored settings. Key order does not matter. */
export class NavigationSettingsHash {
    private constructor(private readonly hash: string) {}

    static from(settings: NavigationSettings): NavigationSettingsHash {
        const hash = Sha256Hash.fromValue({
            global: settings.global,
            languages: settings.languages
        });
        return new NavigationSettingsHash(hash.toString());
    }

    toString(): string {
        return this.hash;
    }
}
