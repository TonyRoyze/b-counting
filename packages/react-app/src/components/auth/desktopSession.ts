export const isDesktop = () => "__TAURI__" in window;
export function webSignInUrl() {
  const value = import.meta.env.VITE_AUTH_WEB_URL ?? (import.meta.env.DEV ? "http://localhost:5173" : "");
  if (!value) throw new Error("Set VITE_AUTH_WEB_URL to the B Counting website before building the desktop app.");
  const url = new URL(value);
  if (url.protocol !== "https:" && !(url.protocol === "http:" && url.hostname === "localhost")) throw new Error("Sign-in requires HTTPS or localhost.");
  return url;
}
export const token = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, "0")).join("");
export async function digest(value: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("");
}
export const toBase64 = (bytes: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
export const fromBase64 = (value: string) => Uint8Array.from(atob(value), char => char.charCodeAt(0));
export async function encryptRefreshToken(publicKey: string, refreshToken: string) {
  const key = await crypto.subtle.importKey("spki", fromBase64(publicKey), { name: "RSA-OAEP", hash: "SHA-256" }, false, ["encrypt"]);
  return toBase64(await crypto.subtle.encrypt({ name: "RSA-OAEP" }, key, new TextEncoder().encode(refreshToken)));
}
