import { OriginProbe } from "./abstractions.js";

/**
 * A `no-cors` `HEAD` request. Its response is opaque, which is enough: only whether the browser
 * could open a connection matters. A refused connection rejects within milliseconds.
 */
class FetchOriginProbeImpl implements OriginProbe.Interface {
    async isReachable(origin: string): Promise<boolean> {
        try {
            await fetch(origin, { method: "HEAD", mode: "no-cors", cache: "no-store" });
            return true;
        } catch {
            return false;
        }
    }
}

export const FetchOriginProbe = OriginProbe.createImplementation({
    implementation: FetchOriginProbeImpl,
    dependencies: []
});
