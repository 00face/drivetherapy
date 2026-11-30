/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Static-Host Browser OAuth 2.0 Callback Bridge (for GitHub Pages / drivetherapy.work.gd)
 * Validates CSRF state, fetches Google userinfo, relays GOOGLE_AUTH_SUCCESS to window.opener
 * and BroadcastChannel('drive_therapy_auth'), and closes the popup.
 */
(async function () {
  const titleEl = document.getElementById('dt-auth-title');
  const statusEl = document.getElementById('dt-auth-status');
  const closeBtn = document.getElementById('dt-close-auth-btn');

  if (closeBtn) {
    closeBtn.addEventListener('click', function () {
      window.close();
    });
  }

  function showError(msg) {
    if (titleEl) titleEl.textContent = 'Google Sign-In Cancelled';
    if (statusEl) statusEl.textContent = msg;
  }

  const hash = (window.location.hash || '').replace(/^#/, '');
  const params = new URLSearchParams(hash);
  const error = params.get('error');
  if (error) {
    showError('Google returned: ' + error);
    return;
  }

  const accessToken = params.get('access_token');
  const expiresIn = parseInt(params.get('expires_in') || '3600', 10) || 3600;
  const scope = params.get('scope') || '';
  const state = params.get('state') || '';

  if (!accessToken) {
    showError('No access token was returned by Google.');
    return;
  }

  try {
    const expectedState = sessionStorage.getItem('dt_static_oauth_state');
    if (expectedState && state !== expectedState) {
      showError('OAuth state verification failed. Please retry Sign-In.');
      return;
    }
    sessionStorage.removeItem('dt_static_oauth_state');
  } catch {
    // Ignore storage restriction
  }

  let userInfo = {};
  try {
    const res = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: 'Bearer ' + accessToken },
    });
    if (res.ok) {
      userInfo = await res.json();
    }
  } catch {
    // Proceed with token even if userinfo fetch is blocked
  }

  const email = userInfo.email || '';
  const name = userInfo.name || email || 'Google User';
  const avatarUrl = userInfo.picture || '';

  const payload = {
    accessToken: accessToken,
    expiresIn: expiresIn,
    scope: scope,
    email: email,
    name: name,
    avatarUrl: avatarUrl,
    user: {
      displayName: name,
      email: email,
      photoURL: avatarUrl,
    },
    userInfo: {
      email: email,
      name: name,
      picture: avatarUrl,
    },
    channels: email
      ? [
          {
            id: 'primary_' + email,
            name: name,
            handle: email,
            avatarUrl: avatarUrl,
            accountType: 'primary',
          },
        ]
      : [],
  };

  try {
    const raw = JSON.stringify(payload);
    const combined = 'dt_sec_token_v2::' + raw;
    const obfuscated = btoa(unescape(encodeURIComponent(combined)));
    sessionStorage.setItem('dt_oauth_session_v2', obfuscated);
  } catch {}

  try {
    const bc = new BroadcastChannel('drive_therapy_auth');
    bc.postMessage({ type: 'GOOGLE_AUTH_SUCCESS', payload: payload });
    bc.close();
  } catch {}

  try {
    if (window.opener && !window.opener.closed) {
      window.opener.postMessage({ type: 'GOOGLE_AUTH_SUCCESS', payload: payload }, window.location.origin);
    }
  } catch {}

  if (titleEl) titleEl.textContent = 'Connected to Drive Therapy';
  if (statusEl) statusEl.textContent = 'Signed in as ' + (email || name) + '. Returning to studio…';

  setTimeout(function () {
    window.close();
  }, 350);
})();
