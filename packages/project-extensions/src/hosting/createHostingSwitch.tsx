import React from "react";
import { ProjectHosting } from "@webiny/project/extensions/hosting/index.js";
import type { HostingType } from "@webiny/project/extensions/hosting/index.js";

type HostingVersions = Partial<Record<HostingType, React.ComponentType<any>>>;

/*
 * The props of every hosting type's version, as a union, so each hosting type's set of props
 * type-checks on its own.
 */
type HostingSwitchProps<TVersions extends HostingVersions> =
    TVersions[keyof TVersions] extends infer TVersion
        ? TVersion extends React.ComponentType<infer TProps>
            ? TProps
            : never
        : never;

/*
 * A namespace member for an extension that has a different version per hosting type, such as
 * `Infra.Crypto.Encryption`: the AWS version passes the secrets as build params, while the
 * standalone version takes no secrets at all (the API reads them from env vars). Renders the
 * version for the project's hosting type, and throws in a project of a hosting type that has none.
 */
export const createHostingSwitch = <TVersions extends HostingVersions>(
    name: string,
    versions: TVersions
) => {
    const supported = Object.keys(versions) as HostingType[];

    const HostingSwitch = (props: HostingSwitchProps<TVersions>) => {
        const hosting = ProjectHosting.fromEnv();
        hosting.assertSupportedBy(name, supported);

        const Version = versions[hosting.type] as React.ComponentType<any>;
        // Each version gets the props of its own hosting type, which the union above includes.
        return <Version {...(props as object)} />;
    };

    return HostingSwitch;
};
