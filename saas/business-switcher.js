/* SaaS Business Switcher
 * Mount only in the SaaS client after Firebase Authentication is initialized.
 * This module is intentionally isolated from the legacy admin-only manager.
 */
(function (window, document) {
  "use strict";

  const STORAGE_KEY = "sbm_saas_active_business_v1";
  const API_URL = "/api/saas/businesses";

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function readSelection() {
    try { return sessionStorage.getItem(STORAGE_KEY) || ""; }
    catch (_) { return ""; }
  }

  function saveSelection(id) {
    try {
      if (id) sessionStorage.setItem(STORAGE_KEY, id);
      else sessionStorage.removeItem(STORAGE_KEY);
    } catch (_) { /* Private browsing may disable session storage. */ }
  }

  function mount(options) {
    options = options || {};
    const root = typeof options.root === "string"
      ? document.querySelector(options.root)
      : options.root;
    const auth = options.auth;
    if (!root || !auth || typeof auth.currentUser === "undefined") {
      throw new Error("Business Switcher requires a root element and initialized Firebase Auth.");
    }

    let businesses = [];
    let selectedId = readSelection();
    let busy = false;
    let destroyed = false;

    root.innerHTML = `
      <section class="saas-switcher" aria-label="ব্যবসা নির্বাচন">
        <div class="saas-switcher-heading">
          <div><span class="saas-switcher-kicker">WORKSPACE</span><strong>আপনার ব্যবসা</strong></div>
          <button type="button" class="saas-switcher-refresh" data-action="refresh" aria-label="তালিকা রিফ্রেশ">↻</button>
        </div>
        <label class="saas-switcher-label" for="saas-business-select">সক্রিয় ব্যবসা</label>
        <select id="saas-business-select" data-role="select" disabled>
          <option value="">ব্যবসার তালিকা লোড হচ্ছে…</option>
        </select>
        <p class="saas-switcher-status" data-role="status" aria-live="polite">ব্যবসার তালিকা আনা হচ্ছে…</p>
      </section>`;

    const select = root.querySelector("[data-role=select]");
    const status = root.querySelector("[data-role=status]");
    const refreshButton = root.querySelector("[data-action=refresh]");

    function setStatus(message, isError) {
      status.textContent = message;
      status.dataset.error = isError ? "true" : "false";
    }

    function emitSelection(business, source) {
      const detail = { business: business || null, businessId: business ? business.businessId : "", source: source || "user" };
      saveSelection(detail.businessId);
      window.dispatchEvent(new CustomEvent("sbm:business-changed", { detail }));
      if (typeof options.onChange === "function") options.onChange(detail.business, detail);
    }

    function render() {
      if (!businesses.length) {
        select.innerHTML = '<option value="">কোনো সক্রিয় ব্যবসা পাওয়া যায়নি</option>';
        select.disabled = true;
        return;
      }
      select.innerHTML = businesses.map(business =>
        '<option value="' + escapeHtml(business.businessId) + '">' +
        escapeHtml(business.name) + ' · ' + escapeHtml(business.role) +
        '</option>'
      ).join("");
      const exists = businesses.some(item => item.businessId === selectedId);
      if (!exists) selectedId = businesses[0].businessId;
      select.value = selectedId;
      select.disabled = false;
    }

    async function load() {
      if (busy || destroyed) return;
      const user = auth.currentUser;
      if (!user) {
        businesses = [];
        select.innerHTML = '<option value="">প্রথমে লগইন করুন</option>';
        select.disabled = true;
        setStatus("লগইন করা নেই।", true);
        return;
      }
      busy = true;
      refreshButton.disabled = true;
      setStatus("ব্যবসার তালিকা আনা হচ্ছে…", false);
      try {
        const token = await user.getIdToken();
        const response = await fetch(API_URL, {
          method: "GET",
          headers: { Authorization: "Bearer " + token, Accept: "application/json" },
          cache: "no-store"
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.message || payload.error || "তালিকা আনা যায়নি।");
        businesses = Array.isArray(payload.businesses) ? payload.businesses : [];
        render();
        const active = businesses.find(item => item.businessId === selectedId) || businesses[0] || null;
        if (active) {
          const changed = active.businessId !== readSelection();
          selectedId = active.businessId;
          emitSelection(active, changed ? "restore-or-default" : "refresh");
          setStatus(businesses.length + "টি সক্রিয় ব্যবসা পাওয়া গেছে।", false);
        } else {
          selectedId = "";
          saveSelection("");
          emitSelection(null, "empty");
          setStatus("এখনো কোনো সক্রিয় ব্যবসা যুক্ত নেই।", false);
        }
      } catch (error) {
        setStatus("ব্যবসার তালিকা লোড হয়নি: " + (error.message || "অজানা সমস্যা"), true);
      } finally {
        busy = false;
        refreshButton.disabled = false;
      }
    }

    function onChange() {
      selectedId = select.value;
      const business = businesses.find(item => item.businessId === selectedId) || null;
      if (business) {
        emitSelection(business, "user");
        setStatus("সক্রিয় ব্যবসা: " + business.name, false);
      }
    }

    select.addEventListener("change", onChange);
    refreshButton.addEventListener("click", load);
    load();

    return {
      refresh: load,
      getActiveBusiness: () => businesses.find(item => item.businessId === selectedId) || null,
      destroy: () => {
        destroyed = true;
        select.removeEventListener("change", onChange);
        refreshButton.removeEventListener("click", load);
        root.innerHTML = "";
      }
    };
  }

  window.SaaSBusinessSwitcher = { mount, storageKey: STORAGE_KEY };
})(window, document);
