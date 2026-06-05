/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Resolves the true client-facing origin of the application.
 * Prevents sharing links containing "aistudio.google.com" or localhost when running inside iframe.
 */
export function getAppOrigin(): string {
  // 1. Try to read from localStorage cached server origin
  try {
    const cached = localStorage.getItem('quiz_app_origin');
    if (cached && !cached.includes('aistudio.google.com')) {
      return cached;
    }
  } catch (e) {
    console.error('Error reading quiz_app_origin from localStorage:', e);
  }

  // 2. Try window.location.origin if it is valid (not aistudio.google.com)
  if (typeof window !== 'undefined' && window.location) {
    const origin = window.location.origin;
    if (origin && !origin.includes('aistudio.google.com')) {
      return origin;
    }
  }

  // 3. Fallback to a default if still on aistudio.google.com
  // We can look at the current location to see if we can derive a fallback, or just return the location.origin
  return typeof window !== 'undefined' ? window.location.origin : '';
}

/**
 * Initializes and fetches the real server origin.
 */
export async function initAppOrigin(): Promise<string> {
  try {
    const res = await fetch(getApiUrl('/api/share-origin'));
    if (res.ok) {
      const data = await res.json();
      if (data.origin && !data.origin.includes('aistudio.google.com')) {
        localStorage.setItem('quiz_app_origin', data.origin);
        return data.origin;
      }
    }
  } catch (err) {
    console.error('Failed to fetch real share origin from backend:', err);
  }
  return getAppOrigin();
}

/**
 * Resolves the absolute backend API URL.
 * Allows pointing to an external free backend server (like Render, Koyeb, or Railway)
 * via VITE_API_BASE_URL, otherwise defaults to local host.
 */
export function getApiUrl(path: string): string {
  const baseUrl = (import.meta as any).env?.VITE_API_BASE_URL || '';
  const formattedPath = path.startsWith('/') ? path : `/${path}`;
  return `${baseUrl}${formattedPath}`;
}
