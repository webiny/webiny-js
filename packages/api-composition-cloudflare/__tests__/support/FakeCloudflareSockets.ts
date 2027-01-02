import { registerHooks } from "node:module";
import type { ModuleHooks } from "node:module";
import { connect } from "node:net";
import { Readable } from "node:stream";

const MODULE = "cloudflare:sockets";
const GLOBAL = "__fakeCloudflareSockets";

/*
 * Stands in for the `cloudflare:sockets` module, over Node's own sockets. `writes` collects what
 * each single write sent. The driver imports the module itself, out of reach of Vitest's aliases.
 */
export class FakeCloudflareSockets {
    readonly writes: Uint8Array[] = [];
    // What the next writes fail with.
    writeError: Error | null = null;

    private constructor() {}

    static install(): FakeCloudflareSockets & Disposable {
        const sockets = new FakeCloudflareSockets();
        const globals = globalThis as Record<string, unknown>;
        globals[GLOBAL] = sockets;

        const source = `export const connect = address => globalThis.${GLOBAL}.connect(address);`;
        const url = `data:text/javascript,${encodeURIComponent(source)}`;
        const hooks: ModuleHooks = registerHooks({
            resolve(specifier, context, next) {
                if (specifier === MODULE) {
                    return { url, shortCircuit: true };
                }
                return next(specifier, context);
            }
        });
        const dispose = () => {
            hooks.deregister();
            delete globals[GLOBAL];
        };
        return Object.assign(sockets, { [Symbol.dispose]: dispose });
    }

    connect(address: string) {
        const [host, port] = address.split(":");
        const socket = connect(Number(port), host);
        const closed = new Promise<void>(resolve => socket.once("close", () => resolve()));
        const writable = new WritableStream<Uint8Array>({
            write: data => {
                if (this.writeError) {
                    throw this.writeError;
                }
                this.writes.push(data);
                return new Promise(resolve => socket.write(data, () => resolve()));
            }
        });
        const close = () => {
            socket.destroy();
            return closed;
        };
        return { readable: Readable.toWeb(socket), writable, closed, close };
    }
}
