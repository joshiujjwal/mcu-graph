"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

type PageMetadata = {
  page_location: string;
  page_title: string;
  page_referrer: string;
};

type GtagCommand =
  | ["consent", "default", {
      ad_storage: "denied";
      ad_user_data: "denied";
      ad_personalization: "denied";
    }]
  | ["js", Date]
  | ["config", string, PageMetadata & {
      send_page_view: false;
      allow_google_signals: false;
      allow_ad_personalization_signals: false;
    }]
  | ["event", "page_view", PageMetadata & { send_to: string }];

declare global {
  interface Window {
    dataLayer?: IArguments[];
    gtag?: (...args: GtagCommand) => void;
    mcuGa4?: {
      lastPathname: string | null;
      gtag: (...args: GtagCommand) => void;
    };
    [key: `ga-disable-${string}`]: boolean | undefined;
  }
}

const productionOrigin = "https://mcu-graph.vercel.app";

export function GoogleAnalytics() {
  const pathname = usePathname();

  useEffect(() => {
    const measurementId = process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID;
    const doNotTrack = [
      navigator.doNotTrack,
      "doNotTrack" in window ? window.doNotTrack : undefined,
      "msDoNotTrack" in navigator ? navigator.msDoNotTrack : undefined,
    ].some((value) => value === "1" || value === "yes");
    const globalPrivacyControl =
      "globalPrivacyControl" in navigator && navigator.globalPrivacyControl === true;

    if (
      process.env.NODE_ENV !== "production" ||
      !measurementId ||
      !/^G-[A-Z0-9]+$/.test(measurementId) ||
      window.location.origin !== productionOrigin ||
      doNotTrack ||
      globalPrivacyControl
    ) {
      if (measurementId) window[`ga-disable-${measurementId}`] = true;
      return;
    }

    // Only reviewed, static routes may supply metadata. Never forward a raw URL.
    if (pathname !== "/") {
      if (window.mcuGa4) {
        window[`ga-disable-${measurementId}`] = true;
        window.mcuGa4.lastPathname = null;
      }
      return;
    }
    window[`ga-disable-${measurementId}`] = false;

    const metadata: PageMetadata = {
      page_location: `${productionOrigin}/`,
      page_title: "MCU Graph",
      page_referrer: "",
    };

    if (!window.mcuGa4) {
      const dataLayer = window.dataLayer ?? [];
      window.dataLayer = dataLayer;
      window.gtag = function () {
        // eslint-disable-next-line prefer-rest-params -- gtag requires Arguments queue entries.
        dataLayer.push(arguments);
      };
      window.gtag("consent", "default", {
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
      });
      window.gtag("js", new Date());
      window.gtag("config", measurementId, {
        send_page_view: false,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        ...metadata,
      });
      window.mcuGa4 = { lastPathname: null, gtag: window.gtag };

      // Insert only after browser privacy/host checks; no server-rendered request.
      const script = document.createElement("script");
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
      script.referrerPolicy = "no-referrer";
      script.addEventListener("error", () => {
        console.error("GA4 script failed to load; analytics is unavailable.");
      }, { once: true });
      document.head.appendChild(script);
    }

    if (window.mcuGa4.lastPathname === pathname) return;
    window.mcuGa4.gtag("event", "page_view", { send_to: measurementId, ...metadata });
    window.mcuGa4.lastPathname = pathname;
  }, [pathname]);

  return null;
}
