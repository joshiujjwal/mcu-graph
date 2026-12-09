import { StrictMode } from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GoogleAnalytics } from "@/components/GoogleAnalytics";

const route = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({
  usePathname: () => route.pathname,
}));

// This is a test fixture, not a real measurement ID.
const measurementId = "G-TESTONLY";
const origin = "https://mcu-graph.vercel.app";

function setBrowser(url = `${origin}/?search=private#identity`) {
  const browser = Object.create(window) as Window;
  Object.defineProperty(browser, "location", {
    value: new URL(url),
    configurable: true,
  });
  vi.stubGlobal("window", browser);
  return browser;
}

function commands() {
  return (window.dataLayer ?? []).map((command) => Array.from(command));
}

function scripts() {
  return document.querySelectorAll('script[src*="googletagmanager.com"]');
}

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("NEXT_PUBLIC_GA4_MEASUREMENT_ID", measurementId);
  route.pathname = "/";
  setBrowser();
});

afterEach(() => {
  cleanup();
  scripts().forEach((script) => script.remove());
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("GoogleAnalytics", () => {
  it.each([undefined, "", "not-an-id", "G-<script>"])(
    "loads nothing with missing or malformed configuration: %s",
    (id) => {
      vi.stubEnv("NEXT_PUBLIC_GA4_MEASUREMENT_ID", id);
      render(<GoogleAnalytics />);
      expect(scripts()).toHaveLength(0);
      expect(commands()).toEqual([]);
    },
  );

  it.each([
    "http://localhost:3000/",
    "https://mcu-graph-git-preview.vercel.app/",
    "https://other.example/",
    "http://mcu-graph.vercel.app/",
    "https://mcu-graph.vercel.app:8443/",
    "https://mcu-graph.vercel.app.attacker.example/",
  ])("does not load outside the production origin: %s", (url) => {
    setBrowser(url);
    render(<GoogleAnalytics />);
    expect(scripts()).toHaveLength(0);
    expect(commands()).toEqual([]);
  });

  it("does not load a development build even on the production origin", () => {
    vi.stubEnv("NODE_ENV", "development");
    render(<GoogleAnalytics />);
    expect(scripts()).toHaveLength(0);
    expect(commands()).toEqual([]);
  });

  it.each(["1", "yes"])("respects Do Not Track: %s", (value) => {
    vi.stubGlobal("navigator", { doNotTrack: value });
    render(<GoogleAnalytics />);
    expect(scripts()).toHaveLength(0);
    expect(commands()).toEqual([]);
  });

  it("respects Global Privacy Control", () => {
    vi.stubGlobal("navigator", { globalPrivacyControl: true });
    render(<GoogleAnalytics />);
    expect(scripts()).toHaveLength(0);
    expect(commands()).toEqual([]);
  });

  it.each(["/account/person@example.com", "/reset/secret", "/unknown"])(
    "does not initialize on an unreviewed route: %s",
    (pathname) => {
      route.pathname = pathname;
      setBrowser(`${origin}${pathname}?token=private#identity`);
      render(<GoogleAnalytics />);
      expect(scripts()).toHaveLength(0);
      expect(commands()).toEqual([]);
    },
  );

  it("queues sanitized metadata before loading the tag and emits one initial view", () => {
    document.title = "person@example.com private search";
    render(
      <StrictMode>
        <GoogleAnalytics />
      </StrictMode>,
    );

    expect(scripts()).toHaveLength(1);
    expect(scripts()[0]).toHaveProperty(
      "src",
      `https://www.googletagmanager.com/gtag/js?id=${measurementId}`,
    );
    expect(scripts()[0]).toHaveProperty("referrerPolicy", "no-referrer");
    expect(commands()).toEqual([
      ["consent", "default", {
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
      }],
      ["js", expect.any(Date)],
      ["config", measurementId, {
        send_page_view: false,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        page_location: `${origin}/`,
        page_title: "MCU Graph",
        page_referrer: "",
      }],
      ["event", "page_view", {
        send_to: measurementId,
        page_location: `${origin}/`,
        page_title: "MCU Graph",
        page_referrer: "",
      }],
    ]);
  });

  it("does not duplicate views for rerenders, query/hash changes, or remounts", () => {
    const view = render(<GoogleAnalytics />);
    Object.defineProperty(window, "location", {
      value: new URL(`${origin}/?search=another#other`),
      configurable: true,
    });
    view.rerender(<GoogleAnalytics />);
    view.unmount();
    render(<GoogleAnalytics />);
    expect(scripts()).toHaveLength(1);
    expect(commands().filter(([command]) => command === "event")).toHaveLength(1);
  });

  it("skips unreviewed paths and counts a return to the reviewed page once", () => {
    const view = render(<GoogleAnalytics />);
    route.pathname = "/account/secret";
    view.rerender(<GoogleAnalytics />);
    expect(commands().filter(([command]) => command === "event")).toHaveLength(1);
    expect(window[`ga-disable-${measurementId}`]).toBe(true);
    route.pathname = "/";
    view.rerender(<GoogleAnalytics />);
    expect(commands().filter(([command]) => command === "event")).toHaveLength(2);
    expect(scripts()).toHaveLength(1);
    expect(window[`ga-disable-${measurementId}`]).toBe(false);
    expect(JSON.stringify(commands())).not.toContain("secret");
  });

  it("disables the loaded tag when a route change observes a privacy opt-out", () => {
    const view = render(<GoogleAnalytics />);
    vi.stubGlobal("navigator", { globalPrivacyControl: true });
    route.pathname = "/another";
    view.rerender(<GoogleAnalytics />);
    expect(window[`ga-disable-${measurementId}`]).toBe(true);
    expect(commands().filter(([command]) => command === "event")).toHaveLength(1);
  });

  it("reports a blocked or failed script instead of claiming analytics loaded", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    render(<GoogleAnalytics />);
    scripts()[0].dispatchEvent(new Event("error"));
    expect(error).toHaveBeenCalledWith(
      "GA4 script failed to load; analytics is unavailable.",
    );
  });
});
