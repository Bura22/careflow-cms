/* ═══════════════════════════════════════════════════════════════
   auth.js — CareFlow CMS · Admin Login Controller (v2 fixed)
════════════════════════════════════════════════════════════════ */

'use strict';

const AuthController = (() => {

  const RATE_LIMIT_MS  = 2000;
  const SESSION_LS_KEY = 'cms_auth_session';

  let _lastSubmitTime  = 0;
  let _submitLocked    = false;

  /* ── DOM helpers ── */
  const el  = id => document.getElementById(id);
  const DOM = {
    get view()          { return el('login-view');             },
    get form()          { return el('login-form');              },
    get emailInput()    { return el('login-email');             },
    get pwInput()       { return el('login-password');          },
    get pwToggle()      { return el('login-pw-toggle');         },
    get eyeShow()       { return el('login-eye-show');          },
    get eyeHide()       { return el('login-eye-hide');          },
    get emailErr()      { return el('login-email-error');       },
    get pwErr()         { return el('login-password-error');    },
    get globalErr()     { return el('login-global-error');      },
    get globalErrText() { return el('login-global-error-text'); },
    get submitBtn()     { return el('login-submit-btn');        },
    get btnLabel()      { return el('login-btn-label');         },
    get btnSpinner()    { return el('login-btn-spinner');       },
  };

  /* ── Get or create the Supabase client ── */
  function getClient() {
    if (window.db) return window.db;
    if (window.supabase?.createClient && window.SUPABASE_URL && window.SUPABASE_ANON_KEY) {
      window.db = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
      return window.db;
    }
    return null;
  }

  /* ── Validation ── */
  function validateForm() {
    let valid = true;
    clearFieldErrors();

    const email = DOM.emailInput?.value.trim() || '';
    const pw    = DOM.pwInput?.value || '';

    if (!email) {
      setFieldError(DOM.emailInput, DOM.emailErr, 'Email address is required.');
      valid = false;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFieldError(DOM.emailInput, DOM.emailErr, 'Please enter a valid email address.');
      valid = false;
    }

    if (!pw) {
      setFieldError(DOM.pwInput, DOM.pwErr, 'Password is required.');
      valid = false;
    } else if (pw.length < 6) {
      setFieldError(DOM.pwInput, DOM.pwErr, 'Password must be at least 6 characters.');
      valid = false;
    }

    return valid;
  }

  function setFieldError(inputEl, errorEl, message) {
    inputEl?.classList.add('input-error');
    if (errorEl) errorEl.textContent = message;
  }

  function clearFieldErrors() {
    [DOM.emailInput, DOM.pwInput].forEach(i => i?.classList.remove('input-error'));
    if (DOM.emailErr)  DOM.emailErr.textContent  = '';
    if (DOM.pwErr)     DOM.pwErr.textContent      = '';
    clearGlobalError();
  }

  /* ── Global error banner ── */
  function showGlobalError(message) {
    if (!DOM.globalErr || !DOM.globalErrText) return;
    DOM.globalErrText.textContent = message;
    DOM.globalErr.classList.remove('hidden');
    DOM.globalErr.style.animation = 'none';
    void DOM.globalErr.offsetWidth;
    DOM.globalErr.style.animation = '';
  }

  function clearGlobalError() {
    DOM.globalErr?.classList.add('hidden');
    if (DOM.globalErrText) DOM.globalErrText.textContent = '';
  }

  /* ── Button loading state ── */
  function setLoadingState(loading) {
    if (!DOM.submitBtn) return;
    DOM.submitBtn.disabled = loading;
    DOM.btnLabel?.classList.toggle('hidden', loading);
    DOM.btnSpinner?.classList.toggle('hidden', !loading);
  }

  /* ── Password toggle ── */
  function togglePasswordVisibility() {
    if (!DOM.pwInput) return;
    const isVisible = DOM.pwInput.type === 'text';
    DOM.pwInput.type = isVisible ? 'password' : 'text';
    DOM.pwToggle?.setAttribute('aria-label', isVisible ? 'Show password' : 'Hide password');
    DOM.eyeShow?.classList.toggle('hidden', !isVisible);
    DOM.eyeHide?.classList.toggle('hidden',  isVisible);
  }

  /* ── Parse Supabase errors ── */
  function parseAuthError(error) {
    if (!error) return 'An unexpected error occurred.';
    const msg = (error.message || '').toLowerCase();
    const status = error.status || 0;

    if (msg.includes('invalid login credentials') || msg.includes('invalid email or password'))
      return 'Incorrect email or password. Please try again.';
    if (msg.includes('email not confirmed'))
      return 'Email not confirmed. Check your inbox for a confirmation link.';
    if (msg.includes('user not found'))
      return 'No account found with that email address.';
    if (msg.includes('too many requests') || status === 429)
      return 'Too many attempts. Please wait a few minutes and try again.';
    if (msg.includes('network') || msg.includes('fetch') || !navigator.onLine)
      return 'Network error — check your internet connection and try again.';

    return error.message
      ? error.message.charAt(0).toUpperCase() + error.message.slice(1)
      : 'Authentication failed. Please try again.';
  }

  /* ── Form submit ── */
  async function handleSubmit(e) {
    e.preventDefault();

    const now = Date.now();
    if (_submitLocked || (now - _lastSubmitTime) < RATE_LIMIT_MS) {
      if (!_submitLocked) showGlobalError('Please wait a moment before trying again.');
      return;
    }

    if (!validateForm()) return;

    _submitLocked   = true;
    _lastSubmitTime = now;
    setLoadingState(true);
    clearGlobalError();

    const email    = DOM.emailInput.value.trim();
    const password = DOM.pwInput.value;

    try {
      const client = getClient();
      if (!client) {
        showGlobalError('Database client not ready. Please refresh the page.');
        return;
      }

      const { data, error } = await client.auth.signInWithPassword({ email, password });

      if (error || !data?.session) {
        showGlobalError(parseAuthError(error));
        DOM.pwInput?.focus();
        return;
      }

      /* ── SUCCESS ── */

      // 1. Persist session flag
      localStorage.setItem(SESSION_LS_KEY, '1');

      // 2. Clear the form
      DOM.form?.reset();
      if (DOM.pwInput) DOM.pwInput.type = 'password';
      DOM.eyeShow?.classList.remove('hidden');
      DOM.eyeHide?.classList.add('hidden');

      // 3. Hide the login panel FIRST before anything else renders
      forceHideLoginView();

      // 4. Toast + navigate
      if (typeof window.showToast === 'function') {
        window.showToast('Signed in successfully. Welcome back!', 'success');
      }
      if (typeof window.navigateTo === 'function') {
        window.navigateTo('dashboard');
      }
      if (window.State) {
        window.State.isAuthenticated = true;
      }

      // 5. Now kick off the full app init (data fetch etc.)
      if (typeof window.postAuthInit === 'function') {
        window.postAuthInit();
      }

    } catch (err) {
      console.error('[AuthController] Unexpected error:', err);
      showGlobalError('An unexpected error occurred. Please refresh and try again.');
    } finally {
      setLoadingState(false);
      _submitLocked = false;
    }
  }

  /* ── View helpers ── */
  function forceHideLoginView() {
    // Instantly remove from layout — no transition, no race condition
    const view = DOM.view;
    if (!view) return;
    view.classList.add('hidden');
    view.classList.remove('login-exiting');
  }

  function showLoginView() {
    const view = DOM.view;
    if (!view) return;
    view.classList.remove('hidden', 'login-exiting');
    setTimeout(() => DOM.emailInput?.focus(), 80);
  }

  /* ── Check session on page load ── */
  async function checkExistingSession() {
    try {
      const client = getClient();
      if (!client) return false;

      // getSession() reads from localStorage synchronously inside Supabase SDK
      const { data, error } = await client.auth.getSession();
      if (error || !data?.session) {
        localStorage.removeItem(SESSION_LS_KEY);
        return false;
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  /* ── Sign out ── */
  async function signOut() {
    try {
      const client = getClient();
      if (client?.auth?.signOut) await client.auth.signOut();
    } catch (_) { /* best-effort */ }

    localStorage.removeItem(SESSION_LS_KEY);
    if (window.State) window.State.isAuthenticated = false;
    showLoginView();
    if (typeof window.showToast === 'function') {
      window.showToast('You have been signed out.', 'info');
    }
  }

  /* ── Bind events ── */
  function bindEvents() {
    DOM.form?.addEventListener('submit', handleSubmit);
    DOM.pwToggle?.addEventListener('click', togglePasswordVisibility);

    DOM.emailInput?.addEventListener('input', () => {
      DOM.emailInput.classList.remove('input-error');
      if (DOM.emailErr) DOM.emailErr.textContent = '';
      clearGlobalError();
    });

    DOM.pwInput?.addEventListener('input', () => {
      DOM.pwInput.classList.remove('input-error');
      if (DOM.pwErr) DOM.pwErr.textContent = '';
      clearGlobalError();
    });

    DOM.emailInput?.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); DOM.pwInput?.focus(); }
    });

    document.addEventListener('click', async e => {
      if (e.target.closest('[data-action="sign-out"]')) await signOut();
    });
  }

  /* ── PUBLIC: init() ── */
  async function init() {
    bindEvents();

    // Show login view immediately while we check the session
    // This prevents the SPA flash before we know auth state
    showLoginView();

    const hasSession = await checkExistingSession();

    if (hasSession) {
      forceHideLoginView();
      return true;   // already authenticated
    }

    // Keep login view visible
    return false;
  }

  return { init, signOut, showLoginView, forceHideLoginView };

})();

window.AuthController = AuthController;