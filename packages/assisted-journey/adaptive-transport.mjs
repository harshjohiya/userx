import { discoveryTransport } from './discovery-transport.mjs';

export function adaptiveReadBoundary(scope, seed, signal, deadline, requestLimit = 72) {
  const origin = new URL(scope.url);
  const transport = discoveryTransport(origin, seed.adaptiveCookie, signal);
  let requests = 0;
  let denied = 0;
  const proposals = new Map();
  const boundary = {
    scripts: true, redirects: 0,
    remaining: () => Math.max(1, Math.ceil(Math.min(8000, deadline - performance.now()))),
    get invalid() { return denied > 0 || boundary.redirects > 0; },
    get proposals() { return [...proposals.values()]; },
    get exhausted() { return requests > requestLimit || transport.exhausted; },
    allow(request) {
      if (++requests > requestLimit || signal.aborted || performance.now() >= deadline) return false;
      const url = new URL(request.url);
      const sameOrigin = url.origin === origin.origin && !url.username && !url.password && !url.hash;
      const declared = request.resourceType === 'document'
        ? request.mainFrame && scope.adaptive.pages.includes(url.pathname) && !url.search
        : scope.adaptive.reads.some(({ path, type, query }) => {
            if (query === 'fixture-project' && (typeof seed.projectId !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/u.test(seed.projectId))) return false;
            const search = query === 'fixture-project' ? '?projectId=' + encodeURIComponent(seed.projectId) : '';
            return path === url.pathname && type === request.resourceType && search === url.search;
          });
      if (sameOrigin && declared && ['GET', 'HEAD'].includes(request.method)) return true;
      if (scope.adaptive.exact && sameOrigin && !url.search && ['GET', 'HEAD'].includes(request.method) &&
          /^\/(?:[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)?\/?)+$/u.test(url.pathname) && url.pathname.length <= 100 &&
          ['script', 'stylesheet', 'fetch', 'xhr', 'image', 'font'].includes(request.resourceType) && proposals.size < 20) {
        proposals.set(request.resourceType + ':' + url.pathname, { type: request.resourceType, path: url.pathname });
      }
      // Resource noise such as a missing favicon cannot authorize network access.
      if (!['image', 'other'].includes(request.resourceType) || !sameOrigin || url.pathname !== '/favicon.ico' ||
          !['GET', 'HEAD'].includes(request.method)) denied++;
      return false;
    },
    read(request) { return transport.read(request.url, request.method, boundary.remaining(), request.acceptJson); },
    observed() {},
  };
  return boundary;
}
