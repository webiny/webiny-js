import net from "node:net";
import { Result } from "@webiny/feature/api";
import { NotAnIpAddressError } from "./errors.js";

/**
 * An IP address Webiny may be asked to connect to, e.g. the host of a client's metadata document.
 * Only a public unicast address is fit to fetch from: anything else reaches the deployment's own
 * network (a VPC, the cloud's instance metadata service at 169.254.169.254, `localhost`).
 */
export class NetworkAddress {
    // IANA's special-purpose registries (RFC 6890 and its updates): none of them is a public host.
    private static readonly NOT_PUBLIC = NetworkAddress.createBlockList();

    private constructor(
        private readonly address: string,
        private readonly family: "ipv4" | "ipv6"
    ) {}

    /** An IPv4 or IPv6 address, bracketed or not. A host name fails: it has to be looked up first. */
    static parse(address: string): Result<NetworkAddress, NotAnIpAddressError> {
        const bare = address.replace(/^\[|\]$/g, "");
        const version = net.isIP(bare);
        if (version === 4) {
            return Result.ok(new NetworkAddress(bare, "ipv4"));
        }
        if (version !== 6) {
            return Result.fail(new NotAnIpAddressError(address));
        }

        // An IPv4 address written as IPv6 (`::ffff:127.0.0.1`) is that IPv4 address.
        const unmapped = NetworkAddress.unmapIpv4(bare.toLowerCase());
        const family = net.isIP(unmapped) === 4 ? "ipv4" : "ipv6";
        return Result.ok(new NetworkAddress(unmapped, family));
    }

    isPublic(): boolean {
        return !NetworkAddress.NOT_PUBLIC.check(this.address, this.family);
    }

    toString(): string {
        return this.address;
    }

    // The IPv4 address an IPv4-mapped IPv6 address carries; any other IPv6 address as it is.
    private static unmapIpv4(ipv6: string): string {
        const dotted = ipv6.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
        if (dotted) {
            return dotted[1];
        }

        const hex = ipv6.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
        if (!hex) {
            return ipv6;
        }
        const high = parseInt(hex[1], 16);
        const low = parseInt(hex[2], 16);
        return `${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`;
    }

    private static createBlockList(): net.BlockList {
        const list = new net.BlockList();
        const ipv4: Array<[string, number]> = [
            ["0.0.0.0", 8],
            ["10.0.0.0", 8],
            ["100.64.0.0", 10],
            ["127.0.0.0", 8],
            ["169.254.0.0", 16],
            ["172.16.0.0", 12],
            ["192.0.0.0", 24],
            ["192.0.2.0", 24],
            ["192.88.99.0", 24],
            ["192.168.0.0", 16],
            ["198.18.0.0", 15],
            ["198.51.100.0", 24],
            ["203.0.113.0", 24],
            ["224.0.0.0", 4],
            ["240.0.0.0", 4]
        ];
        for (const [network, prefix] of ipv4) {
            list.addSubnet(network, prefix, "ipv4");
        }

        const ipv6: Array<[string, number]> = [
            ["::", 128],
            ["::1", 128],
            // Not `::ffff:0:0/96`: `BlockList` would match every IPv4 address with it. A mapped
            // address is checked as the IPv4 address it carries instead (`unmapIpv4`).
            ["64:ff9b::", 96],
            ["64:ff9b:1::", 48],
            ["100::", 64],
            ["2001::", 23],
            ["2001:db8::", 32],
            ["2002::", 16],
            ["fc00::", 7],
            ["fe80::", 10],
            ["ff00::", 8]
        ];
        for (const [network, prefix] of ipv6) {
            list.addSubnet(network, prefix, "ipv6");
        }
        return list;
    }
}
