/* ==========================================================================
   Playhead Cycles Studio — Cloud Account, Patch Library & Shareable URL Engine
   - Instant Shareable Studio URLs (#patch=<base64url>) — zero backend required
   - Named Patch Library (localStorage + automatic Firestore Cloud Sync when signed in)
   - .playhead.json preset export & import
   - Optional Firebase Auth (Google + Email/Password) & Firestore sync when configured
   ========================================================================== */

(function (global) {
  'use strict';

  const LOCAL_PATCHES_KEY = 'playhead_cycles_patch_library_v2';
  const FB_SDK_VER = '10.14.1';

  function utf8ToBase64Url(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function base64UrlToUtf8(b64) {
    const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
    const norm = b64.replace(/-/g, '+').replace(/_/g, '/') + pad;
    const bin = atob(norm);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = resolve;
      s.onerror = () => reject(new Error('Failed to load ' + src));
      document.head.appendChild(s);
    });
  }

  class PlayheadCloud {
    constructor() {
      this.fbConfig = global.PLAYHEAD_FIREBASE_CONFIG || {};
      this.firebaseReady = false;
      this.auth = null;
      this.db = null;
      this.user = null;
      this.patches = this._loadLocalPatches();
      this.listeners = new Set();

      if (this.isFirebaseConfigured()) {
        this._initFirebase();
      }
    }

    isFirebaseConfigured() {
      return !!(this.fbConfig && this.fbConfig.apiKey && this.fbConfig.projectId);
    }

    onChange(fn) {
      this.listeners.add(fn);
      return () => this.listeners.delete(fn);
    }

    _notify() {
      this.listeners.forEach((fn) => {
        try { fn(this.getStatus()); } catch (_) {}
      });
    }

    getStatus() {
      return {
        configured: this.isFirebaseConfigured(),
        ready: this.firebaseReady,
        user: this.user ? {
          uid: this.user.uid,
          email: this.user.email || '',
          displayName: this.user.displayName || (this.user.email ? this.user.email.split('@')[0] : 'Creator'),
          photoURL: this.user.photoURL || '',
        } : null,
        patches: this.patches,
      };
    }

    /* -------------------- Shareable Patch URL Encoding -------------------- */
    encodePatchToUrl(patchObj) {
      const json = JSON.stringify(patchObj);
      const token = utf8ToBase64Url(json);
      const base = window.location.href.split('#')[0];
      return `${base}#patch=${token}`;
    }

    decodePatchFromHash(hashStr) {
      const h = String(hashStr || window.location.hash || '');
      if (!h.startsWith('#patch=')) return null;
      try {
        const token = h.slice('#patch='.length);
        const json = base64UrlToUtf8(token);
        const parsed = JSON.parse(json);
        return (parsed && typeof parsed === 'object') ? parsed : null;
      } catch (_) {
        return null;
      }
    }

    /* -------------------- Local + Cloud Patch Library -------------------- */
    _loadLocalPatches() {
      try {
        const raw = localStorage.getItem(LOCAL_PATCHES_KEY);
        const arr = raw ? JSON.parse(raw) : [];
        return Array.isArray(arr) ? arr : [];
      } catch (_) {
        return [];
      }
    }

    _saveLocalPatches() {
      try {
        localStorage.setItem(LOCAL_PATCHES_KEY, JSON.stringify(this.patches));
      } catch (_) {}
    }

    async saveNamedPatch(name, patchData) {
      const cleanName = String(name || 'Untitled Patch').trim().slice(0, 64) || 'Untitled Patch';
      const id = 'p_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
      const item = {
        id,
        name: cleanName,
        data: patchData,
        updatedAt: Date.now(),
        synced: false,
      };
      this.patches.unshift(item);
      if (this.patches.length > 50) this.patches.length = 50;
      this._saveLocalPatches();

      if (this.user && this.db) {
        try {
          await this.db.collection('users').doc(this.user.uid).collection('patches').doc(id).set({
            name: cleanName,
            data: patchData,
            isPublic: false,
            createdAt: global.firebase.firestore.FieldValue.serverTimestamp(),
            updatedAt: global.firebase.firestore.FieldValue.serverTimestamp(),
          });
          item.synced = true;
          this._saveLocalPatches();
        } catch (_) {}
      }

      this._notify();
      return item;
    }

    async deletePatch(id) {
      this.patches = this.patches.filter((p) => p.id !== id);
      this._saveLocalPatches();
      if (this.user && this.db) {
        try {
          await this.db.collection('users').doc(this.user.uid).collection('patches').doc(id).delete();
        } catch (_) {}
      }
      this._notify();
    }

    getPatchById(id) {
      return this.patches.find((p) => p.id === id) || null;
    }

    /* -------------------- Optional Firebase Auth & Firestore Sync -------------------- */
    async _initFirebase() {
      try {
        if (!global.firebase) {
          await loadScript(`https://www.gstatic.com/firebasejs/${FB_SDK_VER}/firebase-app-compat.js`);
          await loadScript(`https://www.gstatic.com/firebasejs/${FB_SDK_VER}/firebase-auth-compat.js`);
          await loadScript(`https://www.gstatic.com/firebasejs/${FB_SDK_VER}/firebase-firestore-compat.js`);
        }
        if (!global.firebase.apps.length) {
          global.firebase.initializeApp(this.fbConfig);
        }
        this.auth = global.firebase.auth();
        this.db = global.firebase.firestore();
        this.firebaseReady = true;

        this.auth.onAuthStateChanged(async (u) => {
          this.user = u || null;
          if (u) {
            await this._pullCloudPatchesAndPlan(u);
          }
          this._notify();
        });
        this._notify();
      } catch (_) {
        this.firebaseReady = false;
      }
    }

    async _pullCloudPatchesAndPlan(u) {
      if (!this.db || !u) return;
      try {
        // Sync server-assigned Pro status from Firestore user doc if present
        const userDoc = await this.db.collection('users').doc(u.uid).get();
        if (userDoc.exists) {
          const data = userDoc.data() || {};
          if (data.plan === 'pro' && global.PlayheadBilling && !global.PlayheadBilling.isPro()) {
            global.PlayheadBilling._saveLicense({
              plan: 'pro',
              key: data.licenseKey || 'CLOUD-PRO',
              provider: 'cloud',
              activatedAt: Date.now(),
            });
          }
        }
        const snap = await this.db.collection('users').doc(u.uid).collection('patches')
          .orderBy('updatedAt', 'desc').limit(40).get();
        const cloudList = [];
        snap.forEach((doc) => {
          const d = doc.data();
          if (d && d.data) {
            cloudList.push({
              id: doc.id,
              name: d.name || 'Cloud Patch',
              data: d.data,
              updatedAt: d.updatedAt && d.updatedAt.toMillis ? d.updatedAt.toMillis() : Date.now(),
              synced: true,
            });
          }
        });
        // Merge cloud + local patches by id
        const byId = new Map();
        cloudList.forEach((p) => byId.set(p.id, p));
        this.patches.forEach((p) => { if (!byId.has(p.id)) byId.set(p.id, p); });
        this.patches = Array.from(byId.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        this._saveLocalPatches();
      } catch (_) {}
    }

    async signInWithGoogle() {
      if (!this.isFirebaseConfigured()) {
        return { ok: false, message: 'Add your Firebase Web config in firebase-config.js to enable Google Sign-In.' };
      }
      if (!this.firebaseReady || !this.auth) {
        return { ok: false, message: 'Firebase Auth is still loading — try again in a moment.' };
      }
      try {
        const provider = new global.firebase.auth.GoogleAuthProvider();
        await this.auth.signInWithPopup(provider);
        return { ok: true, message: 'Signed in with Google!' };
      } catch (err) {
        return { ok: false, message: err.message || 'Google Sign-In failed.' };
      }
    }

    async signInWithEmail(email, password, isSignUp = false) {
      if (!this.isFirebaseConfigured()) {
        return { ok: false, message: 'Add your Firebase Web config in firebase-config.js to enable Cloud Accounts.' };
      }
      if (!this.firebaseReady || !this.auth) {
        return { ok: false, message: 'Firebase Auth is still loading.' };
      }
      try {
        if (isSignUp) {
          await this.auth.createUserWithEmailAndPassword(email, password);
          return { ok: true, message: 'Account created & signed in!' };
        }
        await this.auth.signInWithEmailAndPassword(email, password);
        return { ok: true, message: 'Signed in!' };
      } catch (err) {
        return { ok: false, message: err.message || 'Authentication failed.' };
      }
    }

    async signOut() {
      if (this.auth) {
        try { await this.auth.signOut(); } catch (_) {}
      }
      this.user = null;
      this._notify();
    }
  }

  global.PlayheadCloud = new PlayheadCloud();
})(window);
