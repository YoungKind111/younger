/**
 * 跨页共享 Mock 数据（localStorage）
 * 用法：const list = SharedStore.loadStore('key', 种子数组); 改完 SharedStore.saveStore('key', list);
 */
function loadStore(key, seed) {
  const raw = localStorage.getItem(key);
  if (raw) {
    try { return JSON.parse(raw); } catch (e) { /* 数据损坏则回退种子 */ }
  }
  localStorage.setItem(key, JSON.stringify(seed));
  return seed;
}

function saveStore(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
  try { window.dispatchEvent(new CustomEvent('sharedstorechange', { detail: { key } })); } catch (e) {}
}

window.SharedStore = { loadStore, saveStore };
