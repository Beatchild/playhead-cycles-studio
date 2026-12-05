/* ==========================================================================
   Playhead Cycles Studio — Free / Pro Licensing & Feature Gate Controller
   Supports:
   - Lemon Squeezy License Activation & Validation API (live production)
   - Local encrypted-style persistence (localStorage)
   - Instant Creator Preview Key testing
   - Automatic Pro unlock for paid Electron Desktop builds
   ========================================================================== */

(function (global) {
  'use strict';

  const STORAGE_KEY = 'playhead_cycles_license_v1';

  class PlayheadBilling {
    constructor() {
      this.config = global.PLAYHEAD_BILLING_CONFIG || {
        brandName: 'Playhead Cycles Studio',
        watermarkText: 'playheadcycles.studio',
        checkoutUrls: {},
        lemonSqueezy: { enabled: false },
        autoUnlockDesktop: true,
        previewKeys: ['PLAYHEAD-PRO-DEMO'],
      };
      this.license = this._loadStoredLicense();
      this.listeners = new Set();

      // Re-validate active Lemon Squeezy license quietly in background if enabled
      if (this.license && this.license.provider === 'lemonsqueezy' && this.config.lemonSqueezy && this.config.lemonSqueezy.enabled) {
        this._validateLemonSqueezyQuietly();
      }
    }

    _loadStoredLicense() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (parsed && parsed.plan === 'pro' && parsed.key) return parsed;
      } catch (_) {}
      return null;
    }

    _saveLicense(lic) {
      this.license = lic;
      try {
        if (lic) localStorage.setItem(STORAGE_KEY, JSON.stringify(lic));
        else localStorage.removeItem(STORAGE_KEY);
      } catch (_) {}
      this._notify();
    }

    onChange(fn) {
      this.listeners.add(fn);
      return () => this.listeners.delete(fn);
    }

    _notify() {
      this.listeners.forEach((fn) => {
        try { fn(this.getPlanInfo()); } catch (_) {}
      });
    }

    isDesktopApp() {
      return !!(global.playheadDesktop && global.playheadDesktop.isElectron);
    }

    isPro() {
      if (this.isDesktopApp() && this.config.autoUnlockDesktop) return true;
      return !!(this.license && this.license.plan === 'pro');
    }

    getPlanInfo() {
      if (this.isDesktopApp() && this.config.autoUnlockDesktop) {
        return { plan: 'pro', label: 'Desktop Pro', badge: 'PRO', source: 'desktop' };
      }
      if (this.license && this.license.plan === 'pro') {
        return {
          plan: 'pro',
          label: this.license.provider === 'preview' ? 'Pro Preview' : 'Studio Pro',
          badge: 'PRO',
          source: this.license.provider,
          keyMask: this._maskKey(this.license.key),
        };
      }
      return { plan: 'free', label: 'Free Plan', badge: 'FREE', source: 'free' };
    }

    _maskKey(key) {
      const s = String(key || '');
      if (s.length <= 8) return s;
      return `${s.slice(0, 4)}••••${s.slice(-4)}`;
    }

    /* -------------------- Feature Gates -------------------- */
    isStyleUnlocked(styleObj) {
      if (this.isPro()) return true;
      return !styleObj || styleObj.tier === 'free';
    }

    maxPlayheads() {
      return this.isPro() ? 4 : 2;
    }

    canExportWav() {
      return this.isPro();
    }

    canExportMidi() {
      return this.isPro();
    }

    canUseWebMidi() {
      return this.isPro();
    }

    needsWatermark() {
      return !this.isPro();
    }

    getWatermarkText() {
      return this.config.watermarkText || 'playheadcycles.studio';
    }

    getCheckoutUrl(planKey) {
      const urls = this.config.checkoutUrls || {};
      return (urls[planKey] || '').trim();
    }

    /* -------------------- License Activation -------------------- */
    async activateLicenseKey(rawKey) {
      const key = String(rawKey || '').trim().toUpperCase();
      if (!key || key.length < 6) {
        return { ok: false, message: 'Enter a valid license key.' };
      }

      // 1. Check creator preview keys
      const previewKeys = (this.config.previewKeys || []).map((k) => String(k).toUpperCase());
      if (previewKeys.includes(key)) {
        this._saveLicense({
          plan: 'pro',
          key,
          provider: 'preview',
          activatedAt: Date.now(),
        });
        return { ok: true, message: 'Studio Pro unlocked (Creator Preview)! All 40 styles, WAV, MIDI & clean exports active.' };
      }

      // 2. Live Lemon Squeezy License Activation API
      if (this.config.lemonSqueezy && this.config.lemonSqueezy.enabled) {
        try {
          const instanceName = `Web-${navigator.platform || 'Studio'}-${Math.random().toString(36).slice(2, 7)}`;
          const res = await fetch('https://api.lemonsqueezy.com/v1/licenses/activate', {
            method: 'POST',
            headers: {
              Accept: 'application/json',
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: new URLSearchParams({
              license_key: key,
              instance_name: instanceName,
            }).toString(),
          });
          const data = await res.json();
          if (res.ok && data && data.activated) {
            const expectedStore = String(this.config.lemonSqueezy.storeId || '').trim();
            const actualStore = String((data.meta && data.meta.store_id) || '');
            if (expectedStore && actualStore && expectedStore !== actualStore) {
              return { ok: false, message: 'License key does not belong to this store.' };
            }
            this._saveLicense({
              plan: 'pro',
              key,
              provider: 'lemonsqueezy',
              instanceId: data.instance ? data.instance.id : '',
              activatedAt: Date.now(),
            });
            return { ok: true, message: 'Studio Pro activated! Welcome to Playhead Cycles Pro.' };
          }
          return { ok: false, message: (data && data.error) || 'Invalid or expired license key.' };
        } catch (err) {
          return { ok: false, message: 'Network error validating license key. Please try again.' };
        }
      }

      return {
        ok: false,
        message: 'Invalid key. Try "PLAYHEAD-PRO-DEMO" to preview Pro, or connect your Lemon Squeezy store in billing-config.js.',
      };
    }

    async _validateLemonSqueezyQuietly() {
      try {
        const res = await fetch('https://api.lemonsqueezy.com/v1/licenses/validate', {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: new URLSearchParams({
            license_key: this.license.key,
            instance_id: this.license.instanceId || '',
          }).toString(),
        });
        const data = await res.json();
        if (res.ok && data && data.valid === false) {
          this._saveLicense(null);
        }
      } catch (_) {
        // Offline tolerance: keep active license when offline
      }
    }

    deactivateLicense() {
      this._saveLicense(null);
    }
  }

  global.PlayheadBilling = new PlayheadBilling();
})(window);
