import dns from "node:dns";
import { HostResolver as Abstraction } from "./abstractions.js";

// The resolver Node itself uses (`getaddrinfo`), so `/etc/hosts` and the system's DNS apply.
class DnsHostResolverImpl implements Abstraction.Interface {
    async resolve(hostname: string): Promise<Abstraction.Address[]> {
        const entries = await dns.promises.lookup(hostname, { all: true, verbatim: true });
        return entries.map(entry => {
            const family: 4 | 6 = entry.family === 6 ? 6 : 4;
            return { address: entry.address, family };
        });
    }
}

export const DnsHostResolver = Abstraction.createImplementation({
    implementation: DnsHostResolverImpl,
    dependencies: []
});
