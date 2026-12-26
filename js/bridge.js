// Talks to the optional userscript (lazyladder.user.js) through window.postMessage.
export const bridgeReady = () => Boolean(document.documentElement.dataset.llBridge);

let sequence = 0;

function request(type, payload, timeout = 20000) {
  if (!bridgeReady()) return Promise.reject(new Error('Browser helper not installed'));
  const id = `${Date.now()}-${++sequence}`;
  return new Promise((resolve, reject) => {
    const done = (fn, value) => {
      clearTimeout(timer);
      window.removeEventListener('message', onMessage);
      fn(value);
    };
    const onMessage = (e) => {
      if (e.origin !== location.origin || e.data?.source !== 'll-bridge' || e.data.id !== id) return;
      e.data.ok ? done(resolve, e.data) : done(reject, new Error(e.data.error || 'Helper failed'));
    };
    const timer = setTimeout(() => done(reject, new Error('The browser helper did not answer')), timeout);
    window.addEventListener('message', onMessage);
    window.postMessage({ source: 'll-site', type, id, payload }, location.origin);
  });
}

export const stageSubmission = (payload) => request('submit', payload, 4000);
export const fetchStatement = (contestId, index) => request('statement', { contestId, index }).then((r) => r.html);
