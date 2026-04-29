import { useCallback, useEffect, useState } from "react";
import { UAParser } from "ua-parser-js";

export const useDeviceInfo = () => {
    const [viewport, setViewport] = useState({
        width: window.innerWidth,
        height: window.innerHeight,
    });

    useEffect(() => {
        const update = () =>
            setViewport({
                width: window.innerWidth,
                height: window.innerHeight,
            });

        window.addEventListener("resize", update);
        window.visualViewport?.addEventListener("resize", update);

        return () => {
            window.removeEventListener("resize", update);
            window.visualViewport?.removeEventListener("resize", update);
        };
    }, []);

    const getDeviceInfo = useCallback(async () => {
        const parser = new UAParser();
        const ua = parser.getResult();

        return {
            browser: {
                name: ua.browser.name,
                version: ua.browser.version,
                engine: ua.engine.name,
            },

            os: {
                name: ua.os.name,
                version: ua.os.version,
            },

            device: {
                type: ua.device.type || null,
            },

            display: {
                screenWidth: window.screen.width,
                screenHeight: window.screen.height,
                viewportWidth: viewport.width,
                viewportHeight: viewport.height,
                outerWidth: window.outerWidth,
                outerHeight: window.outerHeight,
                pixelRatio: window.devicePixelRatio,
            },

            network: {
                effectiveType: navigator.connection?.effectiveType || null,
                downlink: navigator.connection?.downlink || null,
                online: navigator.onLine,
            },

            environment: {
                language: navigator.language,
                timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                cookiesEnabled: navigator.cookieEnabled,
            },
        };
    }, [viewport]);

    return { getDeviceInfo, viewport };
};
