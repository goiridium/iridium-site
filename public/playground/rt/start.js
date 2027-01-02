// Starts the app's service worker from a page, such as the one visitors land
// on, or one that shows the app in a frame:
//
//   const { start } = await import('/runtime/start.js');
//   await start({ onProgress: ({ loaded, total }) => { … } });
//   location.replace('/admin');

// start registers the worker at url, or brings it up to date, and resolves
// once the app runs. It resolves to { registration } and what the worker says
// about its build (see IRIDIUM_BUILD in build.js). If a new build can't
// start, the one the visitor already has goes on answering.
export async function start({ url = '/sw.js', scope, onProgress, timeout = 90_000 } = {}) {
  const workers = navigator.serviceWorker;
  if (!workers) throw new Error('This browser has no service workers, which the app needs. They also need HTTPS.');
  const registration = await workers.register(url, { scope, updateViaCache: 'none' });
  const ours = worker => worker && [registration.installing, registration.waiting, registration.active].includes(worker);

  let failure = '';
  const listen = ({ source, data }) => {
    if (!ours(source)) return;
    if (data?.type === 'iridium-progress') onProgress?.(data);
    if (data?.type === 'iridium-error') failure = data.message;
  };
  workers.addEventListener('message', listen);
  workers.startMessages();
  try {
    // The browser only looks for a new worker by itself when a page inside the
    // scope loads, and this one may be outside it.
    if (registration.active && !registration.installing && !registration.waiting) await registration.update().catch(() => {});
    const next = registration.installing ?? registration.waiting;
    if (next) await settled(next, registration);
    if (!registration.active) throw new Error(failure || "it couldn't be installed");
    return { registration, ...await ask(registration, timeout) };
  } finally {
    workers.removeEventListener('message', listen);
  }
}

// keepAlive keeps the browser from stopping the worker, which it does after
// about 30 idle seconds, while this page is on screen. It returns a function
// that stops doing so. Pages of your app do the same with client.js.
export function keepAlive(registration) {
  const timer = setInterval(() => {
    if (document.visibilityState === 'visible') registration.active?.postMessage('ping');
  }, 20_000);
  return () => clearInterval(timer);
}

// settled waits until worker is in charge, or has given up. Another tab can
// hold up the switch from an older worker, so that one is used after a while.
function settled(worker, registration) {
  return new Promise(resolve => {
    const check = () => {
      if (worker.state === 'activated' || worker.state === 'redundant') resolve();
      else if (worker.state !== 'installing' && registration.active && registration.active !== worker) setTimeout(resolve, 2000);
    };
    worker.addEventListener('statechange', check);
    check();
  });
}

// ask has the worker start the app, and resolves with its answer. A worker that
// is replaced meanwhile never answers, so its successor is asked instead.
function ask(registration, timeout) {
  return new Promise((resolve, reject) => {
    let asked;
    const done = (settle, value) => {
      clearTimeout(timer);
      clearInterval(watch);
      navigator.serviceWorker.removeEventListener('message', answer);
      settle(value);
    };
    const answer = ({ source, data }) => {
      if (source !== asked) return;
      if (data?.type === 'iridium-ready') done(resolve, data);
      if (data?.type === 'iridium-error') done(reject, new Error(data.message));
    };
    const post = () => {
      if (!registration.active || registration.active === asked) return;
      asked = registration.active;
      asked.postMessage('boot');
    };
    const timer = setTimeout(() => done(reject, new Error('it took too long to start')), timeout);
    const watch = setInterval(post, 100);
    navigator.serviceWorker.addEventListener('message', answer);
    post();
  });
}
