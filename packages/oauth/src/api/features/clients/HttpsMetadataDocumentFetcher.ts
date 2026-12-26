import dns from "node:dns";
import https from "node:https";
import type { IncomingMessage } from "node:http";
import type { LookupFunction } from "node:net";
import { Result } from "@webiny/feature/api";
import type { ClientMetadataDocumentUrl } from "~/api/domain/ClientMetadataDocumentUrl.js";
import { METADATA_DOCUMENT_MAX_BYTES } from "~/api/domain/constants.js";
import { METADATA_DOCUMENT_TIMEOUT_MS } from "~/api/domain/constants.js";
import { MetadataDocumentFetchError } from "~/api/domain/errors.js";
import { PrivateAddressError } from "~/api/domain/errors.js";
import { MetadataDocumentLifetime } from "~/api/domain/MetadataDocumentLifetime.js";
import { NetworkAddress } from "~/api/domain/NetworkAddress.js";
import { MetadataDocumentFetcher } from "./abstractions.js";

type Outcome = Result<MetadataDocumentFetcher.Fetched, MetadataDocumentFetchError>;

/*
 * Resolves the host the way Node would, and refuses it when any of its addresses isn't public. The
 * socket then connects to an address this function returned, so a second DNS answer (rebinding)
 * can't swap in a private one between the check and the connection. An answer that isn't an IP
 * address can't be checked, so it's refused too.
 */
const publicOnlyLookup: LookupFunction = (hostname, options, callback) => {
    dns.lookup(hostname, { ...options, all: true }, (error, addresses) => {
        if (error) {
            callback(error, "", 0);
            return;
        }

        const refused = addresses.some(entry => {
            const address = NetworkAddress.parse(entry.address);
            return address.isFail() || !address.value.isPublic();
        });
        if (refused || addresses.length === 0) {
            callback(new PrivateAddressError(), "", 0);
            return;
        }

        if (options.all) {
            callback(null, addresses);
            return;
        }
        const [first] = addresses;
        callback(null, first.address, first.family);
    });
};

const readBody = (response: IncomingMessage, url: string): Promise<Outcome> => {
    return new Promise(resolve => {
        const fail = (reason: string) => {
            resolve(Result.fail(new MetadataDocumentFetchError(url, reason)));
        };

        if (response.statusCode !== 200) {
            response.resume();
            fail(`it answered ${response.statusCode}, not 200. Redirects aren't followed.`);
            return;
        }

        const declared = Number(response.headers["content-length"]);
        if (declared > METADATA_DOCUMENT_MAX_BYTES) {
            response.destroy();
            fail(`it is larger than ${METADATA_DOCUMENT_MAX_BYTES} bytes.`);
            return;
        }

        const chunks: Buffer[] = [];
        let size = 0;
        response.on("data", (chunk: Buffer) => {
            size += chunk.length;
            if (size > METADATA_DOCUMENT_MAX_BYTES) {
                response.destroy();
                fail(`it is larger than ${METADATA_DOCUMENT_MAX_BYTES} bytes.`);
                return;
            }
            chunks.push(chunk);
        });
        response.on("error", error => fail(error.message));
        response.on("end", () => {
            const text = Buffer.concat(chunks).toString("utf8");
            let document: unknown;
            try {
                document = JSON.parse(text);
            } catch {
                fail("it isn't JSON.");
                return;
            }

            const lifetime = MetadataDocumentLifetime.fromCacheControl(
                response.headers["cache-control"]
            );
            resolve(Result.ok({ document, lifetime }));
        });
    });
};

class HttpsMetadataDocumentFetcherImpl implements MetadataDocumentFetcher.Interface {
    async fetch(url: ClientMetadataDocumentUrl): Promise<Outcome> {
        const href = url.toString();

        // A host written as an IP address is connected to as it is, without a lookup to check it
        // in, so it's checked here. A host name is checked by `publicOnlyLookup`.
        const literal = NetworkAddress.parse(url.hostname());
        if (literal.isOk() && !literal.value.isPublic()) {
            const reason = new PrivateAddressError().message;
            return Result.fail(new MetadataDocumentFetchError(href, reason));
        }

        return new Promise<Outcome>(resolve => {
            let settled = false;
            const finish = (outcome: Outcome) => {
                if (settled) {
                    return;
                }
                settled = true;
                clearTimeout(deadline);
                resolve(outcome);
            };

            const request = https.request(
                href,
                {
                    method: "GET",
                    headers: { accept: "application/json" },
                    lookup: publicOnlyLookup,
                    // A fresh connection every time: a pooled one could be to an address checked
                    // for another host.
                    agent: false
                },
                response => {
                    readBody(response, href).then(finish);
                }
            );

            // The whole exchange, not only an idle socket, must finish in time.
            const deadline = setTimeout(() => {
                request.destroy();
                const seconds = METADATA_DOCUMENT_TIMEOUT_MS / 1000;
                finish(
                    Result.fail(new MetadataDocumentFetchError(href, `no answer in ${seconds}s.`))
                );
            }, METADATA_DOCUMENT_TIMEOUT_MS);

            // A `PrivateAddressError` from `publicOnlyLookup` arrives here too, with its reason.
            request.on("error", error => {
                finish(Result.fail(new MetadataDocumentFetchError(href, error.message)));
            });
            request.end();
        });
    }
}

export const HttpsMetadataDocumentFetcher = MetadataDocumentFetcher.createImplementation({
    implementation: HttpsMetadataDocumentFetcherImpl,
    dependencies: []
});
