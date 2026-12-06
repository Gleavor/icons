// Analytics: the same PostHog project and setup as the Gleavor studio site, so
// gleavor.com is counted as one site. Cookieless, no banner, no autocapture, no session recording. Events go to
// /gx/ on gleavor.com, a proxy run by the studio site's Worker (private Gleavor/site repository), so they only
// arrive from gleavor.com itself, not from workers.dev Previews. Loads when the page is idle, so it never delays
// the icons. Not loaded inside a frame (embedded previews). The key is PostHog's public project token
// (write-only); keep it equal to the studio site's. An empty key turns analytics off.
const POSTHOG_KEY = "phc_u45itwhWfhjDu4mhcigb5zf3JbFK6mjpzZsjBkSMxPkf";
const POSTHOG_UI = "https://eu.posthog.com";

let send = null;
const queue = [];

// track(event, props) sends an event; calls made before PostHog loads wait in the queue.
export function track(event, props) {
  if (send) send(event, props);
  else if (queue.length < 50) queue.push([event, props]);
}

export function startAnalytics({ inFrame }) {
  if (!POSTHOG_KEY || inFrame) return;
  const start = async () => {
    const { default: posthog } = await import("posthog-js");
    posthog.init(POSTHOG_KEY, {
      api_host: "/gx",
      ui_host: POSTHOG_UI,
      defaults: "2026-08-30",
      cookieless_mode: "always",
      person_profiles: "identified_only",
      autocapture: false,
      capture_pageview: true,
      capture_pageleave: true,
      capture_dead_clicks: false,
      capture_heatmaps: false,
      capture_exceptions: false,
      disable_session_recording: true,
      disable_surveys: true,
      disable_product_tours: true,
      disable_web_experiments: true,
      disable_external_dependency_loading: true,
      advanced_disable_flags: true,
    });
    send = (e, p) => posthog.capture(e, p);
    for (const [e, p] of queue.splice(0)) send(e, p);
  };
  if (window.requestIdleCallback) requestIdleCallback(start, { timeout: 3000 });
  else setTimeout(start, 1500);
}
