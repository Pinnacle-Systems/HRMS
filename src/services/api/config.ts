// The backend's CORS rules reject a dev page opened from the LAN IP or over https, so in those
// cases requests go through the Vite dev proxy (see vite.config.ts). http://localhost and builds
// are unaffected.
const useDevProxy =
  import.meta.env.DEV &&
  typeof window !== 'undefined' &&
  (window.location.protocol === 'https:' ||
    !['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname));

export const API_CONFIG = {
  // baseURL: 'http://122.166.169.82:7091/api',
  baseURL: useDevProxy
    ? '/dev-proxy/api'
    : import.meta.env.VITE_API_URL || 'http://122.166.169.82:7091/api',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
    'accept': '*/*' ,
    'Accept': 'application/json',
  },
};