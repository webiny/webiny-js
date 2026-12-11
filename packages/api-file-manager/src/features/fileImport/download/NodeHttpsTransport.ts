import https from "node:https";
import type { IncomingMessage } from "node:http";
import type { LookupFunction } from "node:net";
import { HttpsTransport as Abstraction } from "./abstractions.js";

const USER_AGENT = "Webiny-File-Manager/1.0 (file import)";

class NodeHttpsTransportImpl implements Abstraction.Interface {
    get(request: Abstraction.Request): Promise<Abstraction.Response> {
        /*
         * Answers every lookup with the address the download already checked, so a second DNS
         * answer (rebinding) can't swap in a private one. The URL keeps its host name, so TLS
         * verifies the certificate for it and the `Host` header names it.
         */
        const lookup: LookupFunction = (_hostname, options, callback) => {
            if (options.all) {
                callback(null, [{ address: request.address, family: request.family }]);
                return;
            }
            callback(null, request.address, request.family);
        };

        return new Promise((resolve, reject) => {
            const outgoing = https.request(
                request.url,
                {
                    method: "GET",
                    headers: { "user-agent": USER_AGENT, accept: "*/*" },
                    lookup,
                    // A fresh connection every time: a pooled one could be to another address.
                    agent: false,
                    signal: request.signal
                },
                (response: IncomingMessage) => {
                    const length = Number(response.headers["content-length"]);
                    const contentLength = Number.isFinite(length) ? length : null;
                    resolve({
                        statusCode: response.statusCode ?? 0,
                        location: response.headers.location ?? null,
                        contentType: response.headers["content-type"] ?? null,
                        contentLength,
                        body: response,
                        discard: () => response.destroy()
                    });
                }
            );
            outgoing.on("error", reject);
            outgoing.end();
        });
    }
}

export const NodeHttpsTransport = Abstraction.createImplementation({
    implementation: NodeHttpsTransportImpl,
    dependencies: []
});
