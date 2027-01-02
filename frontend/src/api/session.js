const TOKEN_KEY = 'tpo_auth_token';

export function getSessionToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function saveSession(token) {
  localStorage.setItem(TOKEN_KEY, token);
  window.dispatchEvent(new Event('session-changed'));
}

export function clearSession(requestToken) {
  // Another login may have completed while the request was in flight.
  if (!requestToken || requestToken !== getSessionToken()) return;
  localStorage.removeItem(TOKEN_KEY);
  window.dispatchEvent(new Event('session-changed'));
}

export function subscribeToSession(onChange) {
  function onStorage(event) {
    if (event.storageArea === localStorage && (event.key === TOKEN_KEY || event.key === null)) {
      onChange();
    }
  }

  window.addEventListener('storage', onStorage);
  window.addEventListener('session-changed', onChange);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('session-changed', onChange);
  };
}
