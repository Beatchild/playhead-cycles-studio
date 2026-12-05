/* ==========================================================================
   Playhead Cycles Studio — Optional Firebase Auth & Cloud Firestore Config
   1. Create a free Firebase project at https://console.firebase.google.com
   2. Enable Authentication (Google + Email/Password) & Cloud Firestore
   3. Paste your Web App config below and deploy firestore.rules:
        npx -y firebase-tools@latest deploy --only firestore:rules
   When apiKey is empty, the Studio runs cleanly in Local-First mode with
   Shareable Patch URLs and zero network requests.
   ========================================================================== */

(function (global) {
  'use strict';

  global.PLAYHEAD_FIREBASE_CONFIG = {
    apiKey: '',
    authDomain: '',
    projectId: '',
    storageBucket: '',
    messagingSenderId: '',
    appId: '',
  };
})(window);
