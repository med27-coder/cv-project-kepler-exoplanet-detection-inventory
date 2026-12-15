// ---------------------------------------------------------------- the installable app (iPhone and Android)
// The map installs from the browser as an app (a progressive web app): its own icon on the home screen, full screen,
// and it keeps working offline (sw.js, manifest.webmanifest, icons from scripts/starmap/make_app_icons.py). One build
// serves both phones: Android's Chrome can install it with one tap (the browser's own prompt, kept here until the
// explorer asks); the iPhone's Safari installs it from its Share menu, so the page shows the steps. GET THE APP in
// Settings and on the welcome screen lets the explorer choose IPHONE or ANDROID.

let appInstallPrompt = null;   // Android/Chrome's install prompt, saved until the explorer chooses ANDROID
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); appInstallPrompt = e; });
window.addEventListener('appinstalled', () => { appInstallPrompt = null; });

// Offline support: only over https (or localhost), never under automated testing unless a test asks (?sw).
if ('serviceWorker' in navigator && window.isSecureContext && (!navigator.webdriver || /[?&]sw\b/.test(location.search))) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

const appInstalled = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
function appPlatformGuess() {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iphone';
  return /Android/.test(ua) ? 'android' : null;
}

const APP_STEPS = {
  iphone: ['Open this page in Safari on your iPhone or iPad.',
    'Tap the Share button (the square with an arrow pointing up).',
    'Scroll down and tap Add to Home Screen, then Add.',
    'Open Star Map from your home screen: it runs full screen and works offline.'],
  android: ['Open this page in Chrome on your Android phone.',
    'Tap the menu (three dots) at the top right.',
    'Tap Install app (on some phones: Add to Home screen), then Install.',
    'Open Star Map from your home screen: it runs full screen and works offline.'],
};

// The choice, then that phone's way in. `panel` is the element to fill (Settings or the welcome screen).
function showAppChoice(panel, pick = null) {
  panel.hidden = false;
  if (appInstalled()) {
    panel.innerHTML = '<p>You are using the app already. Your progress is kept on this device.</p>';
    return;
  }
  const guess = appPlatformGuess();
  const chosen = pick || null;
  const button = p => `<button type="button" class="ghost${p === guess ? ' app-guess' : ''}" data-app="${p}"
    ${chosen === p ? 'aria-pressed="true"' : ''}>${p === 'iphone' ? 'IPHONE' : 'ANDROID'}</button>`;
  const steps = chosen ? `<ol class="app-steps">${APP_STEPS[chosen].map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : '';
  const oneTap = chosen === 'android' && appInstallPrompt
    ? '<button type="button" data-app="install">INSTALL NOW</button>' : '';
  panel.innerHTML = `<p>Which phone is it for?${guess ? ' (This looks like ' + (guess === 'iphone' ? 'an iPhone' : 'an Android phone') + '.)' : ''}</p>
    <div class="app-choice">${button('iphone')}${button('android')}</div>${oneTap}${steps}
    ${chosen ? `<p class="status">The same map as here, nothing extra to download from a store. Your progress stays on
      each device, so the app starts fresh: move it with DOWNLOAD MY EXPLORER ARCHIVE and LOAD AN EXPLORER ARCHIVE in
      Settings.</p>` : ''}`;
  panel.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });   // keep the keyboard's place
  panel.querySelectorAll('[data-app]').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation();
    if (b.dataset.app !== 'install') { showAppChoice(panel, b.dataset.app); return; }
    const prompt = appInstallPrompt;
    appInstallPrompt = null;   // the browser allows one prompt per event
    prompt.prompt();
    prompt.userChoice.finally(() => showAppChoice(panel, 'android'));
  }));
}

// GET THE APP (the camp and Settings) shows or hides its panel, and says which (aria-expanded).
function appPanelToggle(button, panel) {
  if (panel.hidden) showAppChoice(panel); else panel.hidden = true;
  button.setAttribute('aria-expanded', String(!panel.hidden));
}

document.getElementById('set-app').addEventListener('click', e =>
  appPanelToggle(e.currentTarget, document.getElementById('set-app-panel')));
