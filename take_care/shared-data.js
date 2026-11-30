/* 护理日志培训版共享数据与规则。 */
(function () {
  const DEMO = {
    today: '2026-08-11',
    shortDate: '08-11',
    dateLabel: '8月11日',
    user: { name: '刘桂芳', level: '金牌月嫂', empNo: 'YG-1023' },
    currentOrderId: 'ZS-20260807'
  };

  const TASK_DEFS = [
    { key: 'mom', name: '宝妈护理', items: [
      { id: 'M01', name: '测量体温', freq: '按需 · 每日2次（上午/下午）', kind: 'normal', action: 'temp:mom' },
      { id: 'M02', name: '乳房异常情况观察', freq: '每日1次', note: '任一勾选自动上报督导', kind: 'normal', link: 'yuesao-mom-obs.html' },
      { id: 'M05', name: '恶露观察', freq: '产后2周内 · 每日1次', kind: 'normal', link: 'yuesao-mom-obs.html' },
      { id: 'M06', name: '清洁伤口', freq: '产后2周内 · 每日1次', kind: 'normal' },
      { id: 'M07', name: '日常擦身', freq: '按需（未独立洗澡期间）', kind: 'normal' },
      { id: 'M09', name: '宝妈衣服清洁整理', freq: '每日至少1次', kind: 'normal' }
    ] },
    { key: 'baby', name: '宝宝护理', items: [
      { id: 'B01', name: '测量体温', freq: '每日2次（上午/下午）', kind: 'normal', star: true, action: 'temp:baby' },
      { id: 'B02', name: '异常观察（13项）', freq: '每日', note: '有异常须拍照', kind: 'normal', star: true, link: 'yuesao-abnormal.html' },
      { id: 'B03', name: '脐部护理（消毒）', freq: '每日2~3次', kind: 'normal', star: true, link: 'yuesao-abnormal.html' },
      { id: 'B06', name: '宝宝抚触操', freq: '每日1次（洗澡后）', kind: 'normal' },
      { id: 'B08', name: '日光浴', freq: '按需（早晚各1次）', kind: 'normal' },
      { id: 'B09', name: '婴儿剪指甲', freq: '按需', kind: 'normal' },
      { id: 'B10', name: '调整卧姿（三种睡姿）', freq: '每日', kind: 'normal' },
      { id: 'B11', name: '婴儿沐浴', freq: '每日1次（冬季按需）', kind: 'normal' },
      { id: 'B12', name: '早教开发（听觉/视觉/精细动作）', freq: '每日1次', kind: 'normal' },
      { id: 'B14', name: '喂补记录（AD / D3）', freq: '每日 · D3 400IU/天', kind: 'normal', action: 'supp' }
    ] },
    { key: 'clean', name: '清洁整理', items: [
      { id: 'C02', name: '清洗消毒器、温奶器', freq: '每2天1次', kind: 'normal' },
      { id: 'C03', name: '房间清洁物品整理', freq: '每日1次', kind: 'normal' },
      { id: 'C04', name: '房间通风换气', freq: '每日1次', kind: 'normal' },
      { id: 'C05', name: '婴儿床整理、婴儿室清洁', freq: '每日1次', kind: 'normal' },
      { id: 'C07', name: '月嫂自测体温', freq: '每日2次（上午/下午）', kind: 'normal', action: 'temp:worker' }
    ] },
    { key: 'meal', name: '月子餐', items: [
      { id: 'F1', name: '早餐', freq: '07:30', kind: 'normal' },
      { id: 'F2', name: '早点', freq: '按需 · 09:30', kind: 'normal' },
      { id: 'F3', name: '午餐', freq: '11:30', kind: 'normal' },
      { id: 'F4', name: '午点', freq: '按需 · 15:00', kind: 'normal' },
      { id: 'F5', name: '晚餐', freq: '17:30', kind: 'normal' },
      { id: 'F6', name: '晚点', freq: '按需 · 20:00', kind: 'normal' }
    ] }
  ];

  const seeds = {
    done: {},
    records: [],
    vitals: { mom: { am: null, pm: null }, baby: { am: null, pm: null }, worker: { am: null, pm: null } },
    weight: [
      { id: 1, kg: 3.15, date: '08-04', time: '09:40', day: 2 },
      { id: 2, kg: 3.65, date: '08-09', time: '10:20', day: 7 }
    ],
    quota: []
  };

  const DAILY_KEYS = new Set([
    'yuesao_tasks_done', 'yuesao_records', 'yuesao_vitals', 'yuesao_abnormal_submit',
    'yuesao_mom_obs', 'yuesao_events_today', 'yuesao_log_status', 'yuesao_meal_cleaned'
  ]);
  const ORDER_KEYS = new Set(['yuesao_weight', 'yuesao_quota']);
  const GLOBAL_KEYS = new Set(['yuesao_context']);

  function clone(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }

  function getContext() {
    let stored = {};
    try { stored = JSON.parse(localStorage.getItem('yuesao_context') || '{}'); } catch (e) {}
    return {
      userId: stored.userId || DEMO.user.empNo,
      orderId: stored.orderId || DEMO.currentOrderId,
      logDate: stored.logDate || DEMO.today
    };
  }

  function resolveKey(key, overrides = {}) {
    if (GLOBAL_KEYS.has(key)) return key;
    const ctx = Object.assign(getContext(), overrides);
    if (DAILY_KEYS.has(key)) return key + ':' + ctx.userId + ':' + ctx.orderId + ':' + ctx.logDate;
    if (ORDER_KEYS.has(key)) return key + ':' + ctx.userId + ':' + ctx.orderId;
    return key + ':' + ctx.userId;
  }

  function loadStore(key, seed, overrides) {
    return SharedStore.loadStore(resolveKey(key, overrides), clone(seed));
  }

  function saveStore(key, data, overrides) {
    SharedStore.saveStore(resolveKey(key, overrides), data);
  }

  function nowHM() {
    const d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function isLogSubmitted() {
    return !!loadStore('yuesao_log_status', { submitted: false }).submitted;
  }

  function guardEditable() {
    if (!isLogSubmitted()) return true;
    vant.showToast('今日日报已提交，不能修改；如需更正请联系督导');
    return false;
  }

  window.SharedData = {
    DEMO, TASK_DEFS, seeds,
    clone, getContext, resolveKey, loadStore, saveStore, nowHM,
    isLogSubmitted, guardEditable
  };
})();
