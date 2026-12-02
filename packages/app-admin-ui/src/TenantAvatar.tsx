import React from "react";
import { TenantSwitcherPresenter } from "@webiny/app-admin";
import { useAdminConfig } from "@webiny/app-admin";
import { Avatar } from "@webiny/admin-ui";
import type { AvatarImageProps } from "@webiny/admin-ui";

interface TenantAvatarProps {
    tenant: TenantSwitcherPresenter.Tenant;
    /**
     * The tenant the admin is open in. Only its avatar can show a logo set in code
     * (`AdminConfig.Logo`), because that config belongs to the current tenant.
     */
    isCurrent: boolean;
}

interface ConfigLogoProps {
    logo: React.ReactNode;
    label: string;
}

// The same 24px box as the avatars below, so the rows line up.
const ConfigLogo = ({ logo, label }: ConfigLogoProps) => {
    return (
        <span
            className={"flex size-lg shrink-0 items-center justify-center [&_svg]:size-full!"}
            role={"img"}
            aria-label={label}
        >
            {logo}
        </span>
    );
};

/**
 * A tenant's logo, 24px. Root shows the admin's own logo. Any other tenant shows its uploaded logo;
 * without one, the current tenant shows a logo set in code, and the rest show their initials. Webiny's
 * default logo is never shown for a tenant other than root.
 */
export const TenantAvatar = ({ tenant, isCurrent }: TenantAvatarProps) => {
    const { logo, title } = useAdminConfig();

    if (tenant.isRoot) {
        return <ConfigLogo logo={logo.squareLogo} label={title} />;
    }

    if (!tenant.logo && isCurrent && !logo.isDefault) {
        return <ConfigLogo logo={logo.squareLogo} label={tenant.name} />;
    }

    // While the logo loads, the initials wait a moment so they don't flash.
    let image: React.ReactElement<AvatarImageProps> | undefined;
    let fallbackDelayMs = 0;
    if (tenant.logo) {
        image = <Avatar.Image src={tenant.logo} alt={tenant.name} />;
        fallbackDelayMs = 600;
    }

    return (
        <Avatar
            size={"sm"}
            variant={"strong"}
            className={"shrink-0"}
            image={image}
            fallback={
                <Avatar.Fallback delayMs={fallbackDelayMs}>{tenant.initials}</Avatar.Fallback>
            }
        />
    );
};
