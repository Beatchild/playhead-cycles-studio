/* ==========================================================================
   Playhead Cycles Studio — Public Platform & Monetization Configuration
   Edit ONLY this file to connect your live Lemon Squeezy / Paddle / Gumroad
   storefront and start accepting worldwide payments (including Georgia payouts).
   ========================================================================== */

(function (global) {
  'use strict';

  global.PLAYHEAD_BILLING_CONFIG = {
    brandName: 'Playhead Cycles Studio',
    domain: 'playheadcycles.studio',
    supportEmail: 'hello@playheadcycles.studio',
    watermarkText: 'playheadcycles.studio',

    // Pricing displayed on Landing Page & Upgrade Modal
    pricing: {
      monthly:  { price: '$9',  period: '/mo',   label: 'Studio Pro Monthly' },
      yearly:   { price: '$59', period: '/yr',   label: 'Studio Pro Yearly', badge: 'Save 45%' },
      lifetime: { price: '$49', period: 'once',  label: 'Desktop + Pro Lifetime', badge: 'Best Value' },
    },

    // Replace these URLs with your real Lemon Squeezy / Paddle / Gumroad checkout links!
    // Example Lemon Squeezy: 'https://yourstore.lemonsqueezy.com/buy/xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx'
    checkoutUrls: {
      monthly:  '',
      yearly:   '',
      lifetime: '',
    },

    // Optional: Enable real-time Lemon Squeezy License Key verification
    // Set to true once you create a product with "Generate license keys" in Lemon Squeezy.
    lemonSqueezy: {
      enabled: false,
      storeId: '', // Optional: your numeric Lemon Squeezy Store ID for strict verification
    },

    // Desktop Electron builds (.exe / macOS .app) automatically unlock Pro for buyers
    autoUnlockDesktop: true,

    // Creator preview key so you can test Free <-> Pro transitions immediately before launch
    // Remove or change this before public commercial launch if desired.
    previewKeys: ['PLAYHEAD-PRO-DEMO', 'CREATOR-PRO-2026'],
  };
})(window);
