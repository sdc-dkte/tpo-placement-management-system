const TPO_ALLOWED_PREFIXES = [
  '/dashboard',
  '/drives',
  '/companies',
  '/students',
  '/analytics',
  '/tpo',
];

export function resolvePostAuthTarget(role, from) {
  const rawPath = from?.pathname || '';
  const fullFrom = `${rawPath}${from?.search || ''}${from?.hash || ''}`;

  if (role === 'STUDENT') {
    if (rawPath === '/portal' || rawPath.startsWith('/portal/')) {
      return fullFrom;
    }
    return '/portal/dossier';
  }

  if (role === 'TPO') {
    const isTpoRoute = TPO_ALLOWED_PREFIXES.some(
      (prefix) => rawPath === prefix || rawPath.startsWith(`${prefix}/`)
    );
    if (isTpoRoute) {
      return fullFrom;
    }
    return '/dashboard';
  }

  return null;
}
