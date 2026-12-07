import { createAbstraction } from "@webiny/feature/api";

/**
 * Where webinyctl keeps its files: `~/.webinyctl`, or `$WEBINYCTL_HOME`. Only the user can open the
 * folder (0700).
 */
export interface ICtlHome {
    // `config.json`: the profiles and which one is current. No secrets.
    configFile(): string;
    // `credentials/<profile>.json`: tokens, when the OS keychain isn't available. Mode 0600.
    credentialsFile(profile: string): string;
    lockFile(profile: string): string;
    /*
     * The keychain account a profile's tokens are kept under. The keychain is shared by every
     * webinyctl home on the machine, so a home other than the default one gets its own accounts.
     */
    keychainAccount(profile: string): string;
    // Creates the folders (0700) if they don't exist yet.
    ensure(): Promise<void>;
}

export const CtlHome = createAbstraction<ICtlHome>("Ctl/Home");

export namespace CtlHome {
    export type Interface = ICtlHome;
}
