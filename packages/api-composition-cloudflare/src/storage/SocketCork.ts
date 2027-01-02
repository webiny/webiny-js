import * as pgCloudflare from "pg-cloudflare";

type OnWritten = (error?: unknown) => void;

export interface CloudflareSocket {
    write(
        data: Uint8Array | string,
        encodingOrCallback?: BufferEncoding | OnWritten,
        callback?: OnWritten
    ): true | void;
    cork?(): void;
    uncork?(): void;
}

// The package has no types for this export, and outside Cloudflare's runtime it has no socket.
interface PgCloudflare {
    CloudflareSocket?: { prototype: CloudflareSocket };
}

/*
 * pg sends a query with parameters as several messages, and groups them into one write with the
 * socket's `cork()`. Its Cloudflare socket has none, so each message is a write of its own, and the
 * network holds the second one back until the first is acknowledged: about 40 ms for every query.
 * Remove this once `pg-cloudflare` has its own.
 */
export class SocketCork {
    private readonly chunks: Uint8Array[] = [];
    private readonly callbacks: OnWritten[] = [];

    static install(): void {
        const { CloudflareSocket } = pgCloudflare as PgCloudflare;
        if (!CloudflareSocket || CloudflareSocket.prototype.cork) {
            return;
        }
        const { prototype } = CloudflareSocket;
        const write = prototype.write;
        const corks = new WeakMap<CloudflareSocket, SocketCork>();

        prototype.write = function (data, encodingOrCallback, callback) {
            const cork = corks.get(this);
            if (!cork) {
                return write.call(this, data, encodingOrCallback, callback);
            }
            return cork.hold(data, encodingOrCallback, callback);
        };
        prototype.cork = function () {
            if (!corks.has(this)) {
                corks.set(this, new SocketCork());
            }
        };
        prototype.uncork = function () {
            const cork = corks.get(this);
            corks.delete(this);
            cork?.release((data, onWritten) => write.call(this, data, onWritten));
        };
    }

    private hold(
        data: Uint8Array | string,
        encodingOrCallback?: BufferEncoding | OnWritten,
        callback?: OnWritten
    ): true {
        const hasEncoding = typeof encodingOrCallback === "string";
        const encoding = hasEncoding ? encodingOrCallback : "utf8";
        const onWritten = hasEncoding ? callback : (encodingOrCallback ?? callback);

        this.chunks.push(typeof data === "string" ? Buffer.from(data, encoding) : data);
        if (onWritten) {
            this.callbacks.push(onWritten);
        }
        return true;
    }

    private release(write: (data: Uint8Array, onWritten: OnWritten) => void): void {
        const data = Buffer.concat(this.chunks);
        write(data, error => this.callbacks.forEach(onWritten => onWritten(error)));
    }
}
