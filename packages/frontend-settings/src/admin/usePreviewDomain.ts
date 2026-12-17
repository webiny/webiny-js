import { useCallback, useEffect, useState } from "react";
import { autorun } from "mobx";
import { useFeature } from "@webiny/app";
import { GetFrontendSettingsFeature } from "./features/getSettings/feature.js";
import { PreviewDomainFeature } from "./features/previewDomain/feature.js";
import { PreviewDomain } from "./domain/PreviewDomain.js";

/**
 * Resolves the domain used to preview pages and entries.
 *
 * A per-user override (stored in local storage) wins over the Frontend Domain setting.
 * Until the settings are loaded, `previewDomain` is an empty string, so consumers can
 * wait instead of loading a placeholder domain first.
 */
export const usePreviewDomain = () => {
    const { repository } = useFeature(PreviewDomainFeature);
    const [domains, setDomains] = useState(() => repository.getDomains());
    const [error, setError] = useState<string | null>(null);
    const [attempt, setAttempt] = useState(0);

    const { useCase: getSettings } = useFeature(GetFrontendSettingsFeature);

    useEffect(() => {
        let active = true;
        setError(null);
        void getSettings.execute().then(result => {
            if (active && result.isFail()) {
                setError(result.error.message || "Could not load frontend settings.");
            }
        });
        return () => {
            active = false;
        };
    }, [attempt]);

    useEffect(() => {
        return autorun(() => {
            const next = repository.getDomains();
            // Keep the previous object when nothing changed, so React skips the re-render.
            setDomains(prev => (prev.equals(next) ? prev : next));
        });
    }, [repository]);

    const previewDomain = domains.current()?.toString() ?? "";
    const settingsDomain = domains.setting?.toString() ?? null;

    const setPreviewDomain = useCallback(
        (domain: string) => repository.setPreviewDomain(PreviewDomain.parse(domain)),
        [repository]
    );

    const unsetPreviewDomain = useCallback(() => repository.unsetPreviewDomain(), [repository]);

    const retry = useCallback(() => setAttempt(prev => prev + 1), []);

    return {
        previewDomain,
        /**
         * The Frontend Domain setting, or `null` while it is still loading.
         */
        settingsDomain,
        isOverridden: domains.isOverridden(),
        isLoading: !previewDomain && !error,
        error: previewDomain ? null : error,
        setPreviewDomain,
        unsetPreviewDomain,
        retry
    };
};
