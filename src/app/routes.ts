export type AppRoute =
  | {name: 'welcome'}
  | {name: 'request'}
  | {name: 'ticket'}
  | {name: 'verify'; id: string; sig: string; code: string}
  | {name: 'guard'}
  | {name: 'admin'};

function stripBasePath(pathname: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base.slice(0, -1) : base;
  if (normalizedBase && pathname.startsWith(normalizedBase)) {
    const rest = pathname.slice(normalizedBase.length);
    return rest.startsWith('/') ? rest : `/${rest}`;
  }
  return pathname;
}

export function parseRoute(locationLike: Location = window.location): AppRoute {
  const path = stripBasePath(locationLike.pathname).replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(locationLike.search);

  if (path === '/verify' || params.has('id') || params.has('code')) {
    return {
      name: 'verify',
      id: params.get('id') || '',
      sig: params.get('sig') || '',
      code: params.get('code') || '',
    };
  }
  if (path === '/guard') {
    return {name: 'guard'};
  }
  if (path === '/admin') {
    return {name: 'admin'};
  }
  if (path === '/request') {
    return {name: 'request'};
  }
  if (path === '/ticket') {
    return {name: 'ticket'};
  }
  return {name: 'welcome'};
}

export function buildAppUrl(subpath: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  const cleanSub = subpath.replace(/^\/+/, '');
  return `${cleanBase}${cleanSub}`;
}

export function navigateTo(subpath: string): void {
  const url = buildAppUrl(subpath);
  window.history.pushState({}, '', url);
  window.dispatchEvent(new PopStateEvent('popstate'));
}
