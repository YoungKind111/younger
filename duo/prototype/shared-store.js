/**
 * 跨页共享 Mock 数据（localStorage）
 *
 * 注意：localStorage 在部分受限环境（如某些 file:// 打开方式）会抛异常，
 * 此时降级为内存存储（刷新后丢失），保证页面不因异常而白屏。
 */

const memoryStore = {};

function loadStore(key, seed) {
  let raw = null;
  try { raw = localStorage.getItem(key); } catch (e) { /* 受限环境降级内存 */ }
  if (raw != null) {
    try {
      const v = JSON.parse(raw);
      if (v != null) return v;
    } catch (e) { /* 数据损坏则回退种子 */ }
  }
  if (key in memoryStore && memoryStore[key] != null) return memoryStore[key];
  if (seed == null) return null;
  memoryStore[key] = seed;
  try { localStorage.setItem(key, JSON.stringify(seed)); } catch (e) { /* 忽略 */ }
  return seed;
}

function saveStore(key, data) {
  memoryStore[key] = data;
  try { localStorage.setItem(key, JSON.stringify(data)); } catch (e) { /* 忽略 */ }
}

function removeStore(key) {
  delete memoryStore[key];
  try { localStorage.removeItem(key); } catch (e) { /* 受限环境忽略 */ }
}

window.SharedStore = { loadStore, saveStore, removeStore };
