import { siteConfig } from "@/lib/siteConfig";

/**
 * Cookie consent: what the visitor chose, where it is kept, and how it maps
 * onto Google Consent Mode v2.
 *
 * Three categories. Essential is always on: the site sets no cookies of its
 * own, and the one thing it stores is this choice (in localStorage, under
 * CONSENT_KEY). Analytics (Google Analytics 4) and marketing (the LinkedIn
 * Insight Tag) are off until the visitor turns them on, and neither script
 * is requested before then (components/site/CookieConsent.tsx).
 *
 * A choice lasts CONSENT_MAX_AGE_DAYS, then the banner asks again. Bump
 * CONSENT_VERSION when the categories or the tools behind them change, so
 * every visitor is asked afresh.
 */
export const CONSENT_KEY = "mbo-consent";
export const CONSENT_VERSION = 1;
export const CONSENT_MAX_AGE_DAYS = 365;

/** Dispatched on window to open the preferences (the footer button). */
export const OPEN_CONSENT_EVENT = "mbo:cookie-settings";

export type ConsentChoice = { analytics: boolean; marketing: boolean };

/** As stored: short keys, the version and when the choice was made. */
type StoredConsent = { v: number; a: boolean; m: boolean; t: number };

const MAX_AGE_MS = CONSENT_MAX_AGE_DAYS * 24 * 60 * 60 * 1000;

/** The visitor's current choice, or null if they have not made one. */
export function readConsent(): ConsentChoice | null {
  try {
    const raw = window.localStorage.getItem(CONSENT_KEY);
    if (!raw) return null;
    const stored = JSON.parse(raw) as Partial<StoredConsent>;
    if (stored.v !== CONSENT_VERSION || typeof stored.t !== "number") return null;
    if (Date.now() - stored.t > MAX_AGE_MS) return null;
    return { analytics: stored.a === true, marketing: stored.m === true };
  } catch {
    return null;
  }
}

export function writeConsent(choice: ConsentChoice) {
  const stored: StoredConsent = {
    v: CONSENT_VERSION,
    a: choice.analytics,
    m: choice.marketing,
    t: Date.now(),
  };
  try {
    window.localStorage.setItem(CONSENT_KEY, JSON.stringify(stored));
  } catch {
    // Storage blocked: the choice holds for this page view only.
  }
}

/** The Consent Mode v2 signals for a choice. */
export function consentModeFor(choice: ConsentChoice) {
  const marketing = choice.marketing ? "granted" : "denied";
  return {
    analytics_storage: choice.analytics ? "granted" : "denied",
    ad_storage: marketing,
    ad_user_data: marketing,
    ad_personalization: marketing,
  } as const;
}

/**
 * The inline script at the very top of <head> (app/layout.tsx). It runs
 * before any tag can load and:
 *
 * 1. defines gtag() on the dataLayer and sets every Consent Mode signal to
 *    denied by default;
 * 2. re-applies a stored choice straight away, so a returning visitor's
 *    tags start with the right state;
 * 3. loads Google Tag Manager, only when a container ID is configured
 *    (lib/siteConfig.ts), after the defaults.
 *
 * Built from the constants above so the two halves cannot drift apart.
 */
/**
 * Pages and browsers that never send analytics or show the banner: the
 * CMS preview frame (drafts must not be measured), and staff browsers
 * that opted out by visiting any page with ?staff-no-track=on (undo with
 * ?staff-no-track=off). The flag is a preference the visitor asked for,
 * kept in this browser only.
 */
export const NO_TRACK_KEY = "mbo-no-track";
export const NO_TRACK_PATHS = ["/insights/preview/"];
/** Query parameters that are ours, not the visitor's, kept out of analytics. */
export const INTERNAL_PARAMS = ["article", "action", "product", "enquiry", "staff-no-track"];

/**
 * Branch and preview deploys (staging) never load analytics or marketing
 * tags and never send events, so reviews and synthetic test enquiries stay
 * out of the live GA4 property. The banner still shows, so the page can be
 * reviewed as visitors see it. Decided at build time from Netlify's
 * CONTEXT (next.config.ts); production and local builds are unaffected.
 */
export const ANALYTICS_OFF_FOR_DEPLOY = ["branch-deploy", "deploy-preview"].includes(process.env.NEXT_PUBLIC_DEPLOY_CONTEXT ?? "");

export function trackingSuppressed(): boolean {
  if (typeof window === "undefined") return true;
  if (NO_TRACK_PATHS.some((path) => window.location.pathname.startsWith(path))) return true;
  try {
    return window.localStorage.getItem(NO_TRACK_KEY) === "1";
  } catch {
    return false;
  }
}

/** The page address for analytics, without our own parameters. */
export function analyticsLocation(): string {
  const url = new URL(window.location.href);
  for (const key of INTERNAL_PARAMS) url.searchParams.delete(key);
  return url.toString();
}

export function consentBootstrapScript() {
  const gtmId = siteConfig.analytics.gtmId;
  const gtm = gtmId
    ? `(function(w,d,s,l,i){w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s);j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer',${JSON.stringify(gtmId)});`
    : "";
  return [
    "window.dataLayer=window.dataLayer||[];",
    "window.gtag=function(){window.dataLayer.push(arguments);};",
    "gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',functionality_storage:'granted',security_storage:'granted',wait_for_update:500});",
    "gtag('set','ads_data_redaction',true);",
    `try{var c=JSON.parse(localStorage.getItem(${JSON.stringify(CONSENT_KEY)})||'null');`,
    `if(c&&c.v===${CONSENT_VERSION}&&typeof c.t==='number'&&Date.now()-c.t<=${MAX_AGE_MS}){`,
    "var m=c.m?'granted':'denied';",
    "gtag('consent','update',{analytics_storage:c.a?'granted':'denied',ad_storage:m,ad_user_data:m,ad_personalization:m});}",
    "}catch(e){}",
    // Staff opt-out switch and the no-track pages; GTM stays off there.
    `var nt=false;try{var q=/[?&]staff-no-track=(on|off)(&|$)/.exec(location.search);`,
    `if(q){if(q[1]==='on'){localStorage.setItem(${JSON.stringify(NO_TRACK_KEY)},'1');}else{localStorage.removeItem(${JSON.stringify(NO_TRACK_KEY)});}`,
    "var u=new URL(location.href);u.searchParams.delete('staff-no-track');history.replaceState(history.state,'',u);}",
    `nt=localStorage.getItem(${JSON.stringify(NO_TRACK_KEY)})==='1'||${JSON.stringify(NO_TRACK_PATHS)}.some(function(p){return location.pathname.indexOf(p)===0;});`,
    "}catch(e){}",
    gtm && !ANALYTICS_OFF_FOR_DEPLOY ? `if(!nt){${gtm}}` : "",
  ].join("");
}
