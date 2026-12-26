import type { ConsentClientDto } from "./types.js";

/**
 * The app asking for access, as the consent screen introduces it. Anyone can register an app with
 * any name, so the screen says how much the name can be trusted: a self-registered app's name is
 * its own claim, and an app named by its metadata document is vouched for by the site it's on.
 */
export class ConsentClient {
    private constructor(private readonly dto: ConsentClientDto) {}

    static fromDto(dto: ConsentClientDto): ConsentClient {
        return new ConsentClient({ ...dto });
    }

    get name(): string {
        return this.dto.clientName;
    }

    // Shown only when it's `https`: anything else could be a tracking or mixed-content link.
    get logoUri(): string | null {
        const logoUri = this.dto.clientLogoUri;
        if (!logoUri || !logoUri.startsWith("https://")) {
            return null;
        }
        return logoUri;
    }

    // A self-registered app's name is its own claim; an app named by its metadata document is vouched for by its site.
    get isNameVerified(): boolean {
        return this.dto.clientRegistration === "metadataDocument";
    }

    // What the person should know about who is asking, under the consent statement.
    describe(): string {
        if (this.isNameVerified) {
            const site = URL.parse(this.dto.clientId)?.hostname ?? this.dto.clientId;
            return `${this.dto.clientName} is identified by its website, ${site}.`;
        }
        return `${this.dto.clientName} registered itself with Webiny, so its name isn't verified.`;
    }
}
