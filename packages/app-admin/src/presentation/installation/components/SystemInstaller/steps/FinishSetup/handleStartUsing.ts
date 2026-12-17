import { getMachineId } from "@webiny/telemetry/react.js";
import type { RuntimeConfig } from "@webiny/app/features/runtimeConfig/index.js";
import type { ISystemInstallerPresenter } from "~/presentation/installation/presenters/SystemInstaller/abstractions.js";

const DEFAULT_INSTALL_FINISH_URL = "https://www.webiny.com/install/finish";

/**
 * If telemetry is enabled, route the "Start using Webiny" CTA through the
 * marketing site's /install/finish page so the website's anonymous wts_did
 * cookie can be aliased to the deployer's machine_id. Falls through to the
 * local `finishInstallation` flow otherwise.
 *
 * This used to run only when the admin was served from a `.cloudfront.net`
 * host, which meant standalone installs were never aliased and the whole
 * install-to-marketing-visit link was AWS-only. The website side of the
 * handoff drops its matching CloudFront restriction, so both halves of the
 * path now work for any host.
 */
const buildInstallFinishHref = (config: RuntimeConfig.Interface): string | null => {
    if (config.get("REACT_APP_WEBINY_TELEMETRY") === "false") {
        return null;
    }

    if (typeof window === "undefined") {
        return null;
    }

    const machineId = getMachineId();
    if (!machineId) {
        return null;
    }

    const currentUrl = window.location.origin + window.location.pathname;
    const params = new URLSearchParams({
        machine_id: machineId,
        return_to: currentUrl
    });
    const installFinishUrl =
        config.get("REACT_APP_WEBINY_INSTALL_FINISH_URL") || DEFAULT_INSTALL_FINISH_URL;
    return `${installFinishUrl}?${params.toString()}`;
};

export const handleStartUsing = (
    finishInstallation: ISystemInstallerPresenter["finishInstallation"],
    config: RuntimeConfig.Interface
) => {
    if (typeof window !== "undefined") {
        const handoff = buildInstallFinishHref(config);
        if (handoff) {
            window.location.assign(handoff);
            return;
        }
    }
    finishInstallation();
};
