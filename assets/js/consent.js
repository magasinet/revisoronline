(() => {
  "use strict";

  const analyticsOnly = document.currentScript.dataset.googleTags === "analytics";
  let analytics = false;
  let advertising = false;
  let consentSet = false;
  let googleLoaded = false;
  let reloadScheduled = false;
  const dataLayer = window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () {
    dataLayer.push(arguments);
  };

  function googleConsent() {
    const ads = advertising ? "granted" : "denied";
    return {
      analytics_storage: analytics ? "granted" : "denied",
      ad_storage: ads,
      ad_user_data: ads,
      ad_personalization: ads,
    };
  }

  window.gtag("consent", "default", googleConsent());

  function loadGoogle() {
    if (googleLoaded || !(analytics || (!analyticsOnly && advertising))) return;
    googleLoaded = true;
    const tag = document.createElement("script");
    tag.async = true;
    if (analyticsOnly) {
      window.gtag("js", new Date());
      window.gtag("config", "G-MSZ034C6CV");
      tag.src = "https://www.googletagmanager.com/gtag/js?id=G-MSZ034C6CV";
    } else {
      dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      tag.src = "https://www.googletagmanager.com/gtm.js?id=GTM-TL3JG75M";
    }
    document.head.append(tag);
  }

  function removeDeniedGoogleCookies() {
    for (const cookie of document.cookie.split(";")) {
      const name = cookie.split("=", 1)[0].trim();
      const analyticsCookie = /^_(?:ga(?:_[A-Za-z0-9_-]+)?|gid|gat(?:_[A-Za-z0-9_-]+)?)$/.test(name);
      const advertisingCookie = /^_(?:gcl|gac)_[A-Za-z0-9_-]+$/.test(name);
      if ((!analytics && analyticsCookie) || (!advertising && advertisingCookie)) {
        const expired = name + "=; Max-Age=0; Path=/";
        document.cookie = expired;
        document.cookie = expired + "; Domain=" + location.hostname;
        if (location.hostname === "www.digitalbok.se") {
          document.cookie = expired + "; Domain=digitalbok.se";
        }
      }
    }
  }

  function applyConsent(nextAnalytics, nextAdvertising) {
    if (consentSet && analytics === nextAnalytics && advertising === nextAdvertising) return;
    consentSet = true;
    const withdrawal = (analytics && !nextAnalytics) || (advertising && !nextAdvertising);
    analytics = nextAnalytics;
    advertising = nextAdvertising;
    window.gtag("consent", "update", googleConsent());
    removeDeniedGoogleCookies();

    // Reload after a withdrawal to discard tags that have already started in this document.
    if (withdrawal && googleLoaded && !reloadScheduled) {
      reloadScheduled = true;
      setTimeout(() => location.reload(), 0);
    } else if (!reloadScheduled) {
      loadGoogle();
    }
  }

  function restoreConsent(consent) {
    if (consent?.isUserActionCompleted === true && consent.categories) {
      applyConsent(consent.categories.analytics === true, consent.categories.advertisement === true);
    }
  }

  document.addEventListener("cookieyes_banner_load", event => restoreConsent(event.detail));
  document.addEventListener("cookieyes_banner_loaded", () => {
    if (typeof window.getCkyConsent === "function") restoreConsent(window.getCkyConsent());
  });
  document.addEventListener("cookieyes_consent_update", event => {
    const accepted = event.detail?.accepted;
    if (Array.isArray(accepted)) {
      applyConsent(accepted.includes("analytics"), accepted.includes("advertisement"));
    }
  });
})();
