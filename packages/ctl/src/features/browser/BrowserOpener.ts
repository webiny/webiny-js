import open from "open";
import { BrowserOpener as Abstraction } from "./abstractions.js";

class SystemBrowserOpener implements Abstraction.Interface {
    async open(url: string): Promise<boolean> {
        try {
            const child = await open(url);
            // Don't let the browser process keep the CLI alive.
            child.unref();
            return true;
        } catch {
            return false;
        }
    }
}

export const BrowserOpener = Abstraction.createImplementation({
    implementation: SystemBrowserOpener,
    dependencies: []
});
