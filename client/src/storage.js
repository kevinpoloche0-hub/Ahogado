// El acceso al almacenamiento puede fallar en WebView, modo privado u orígenes opacos.
export function getStored(key) {
  try { return globalThis.localStorage?.getItem(key) ?? null; }
  catch { return null; }
}

export function setStored(key, value) {
  try { globalThis.localStorage?.setItem(key, String(value)); return true; }
  catch { return false; }
}

export function removeStored(key) {
  try { globalThis.localStorage?.removeItem(key); return true; }
  catch { return false; }
}
