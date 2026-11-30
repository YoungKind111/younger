/* 护理日志培训：情境操作、结果反馈与独立练习。 */
(function () {
  const ACTIVE_KEY = 'yuesao_training_normal_active';
  const MODE_KEY = 'yuesao_training_mode';
  const GUIDE_KEY = 'yuesao_training_normal_pending_guide';
  const ENTRY_KEY = 'yuesao_training_missing_entry';
  const ISSUE_KEY = 'yuesao_training_issues';
  const FOCUS_KEY = 'yuesao_training_focus_seen';
  const PAGE_URL = 'yuesao-training.html';
  let activeGuide = null;

  function isActive() {
    try { return sessionStorage.getItem(ACTIVE_KEY) === '1'; } catch (e) { return false; }
  }

  function activate() {
    try { sessionStorage.setItem(ACTIVE_KEY, '1'); } catch (e) {}
  }

  function getMode() {
    try { return sessionStorage.getItem(MODE_KEY) === 'independent' ? 'independent' : 'guided'; } catch (e) { return 'guided'; }
  }

  function currentFile() {
    return location.pathname.split('/').pop() || '';
  }

  function ensureDemoContext() {
    SharedData.saveStore('yuesao_context', {
      userId: SharedData.DEMO.user.empNo,
      orderId: SharedData.DEMO.currentOrderId,
      logDate: SharedData.DEMO.today
    });
  }

  function resetData() {
    const remaining = new Set(['M06', 'B14', 'F1', 'B02', 'B03']);
    const tasksDone = {};
    SharedData.TASK_DEFS.flatMap(g => g.items).forEach(item => { tasksDone[item.id] = !remaining.has(item.id); });
    const seeds = {
      yuesao_tasks_done: tasksDone,
      yuesao_records: [],
      yuesao_vitals: { mom: { am: null, pm: null }, baby: { am: null, pm: null }, worker: { am: null, pm: null } },
      yuesao_abnormal_submit: null,
      yuesao_mom_obs: { breast: [], lochia: '正常', lochiaNote: '' },
      yuesao_events_today: [],
      yuesao_log_status: { submitted: false },
      yuesao_meal_cleaned: {},
      yuesao_quota: []
    };
    Object.keys(seeds).forEach(key => SharedData.saveStore(key, SharedData.clone(seeds[key])));
  }

  function start(fresh, mode) {
    ensureDemoContext();
    activate();
    try { sessionStorage.setItem(MODE_KEY, mode || getMode()); } catch (e) {}
    if (fresh) {
      resetData();
      try { sessionStorage.removeItem(ISSUE_KEY); sessionStorage.removeItem(FOCUS_KEY); } catch (e) {}
    }
  }

  function getIssues() {
    try { return JSON.parse(sessionStorage.getItem(ISSUE_KEY) || '{}'); } catch (e) { return {}; }
  }

  function markIssue(stepId) {
    const issues = getIssues();
    issues[stepId] = (issues[stepId] || 0) + 1;
    try { sessionStorage.setItem(ISSUE_KEY, JSON.stringify(issues)); } catch (e) {}
  }

  function isExpectedRecord(stepId, record) {
    const independent = getMode() === 'independent';
    if (stepId === 'feed') return independent
      ? record.kind === 'water' && Number(record.ml) === 30
      : record.kind === 'formula' && Number(record.ml) === 90;
    if (stepId === 'diaper') return independent
      ? record.kind === 'pee'
      : record.kind === 'poop' && record.texture === '稀';
    return true;
  }

  function reviewRecord(stepId, record) {
    const correct = isExpectedRecord(stepId, record);
    if (!correct) markIssue(stepId);
    if (correct || getMode() !== 'guided') return null;
    const expected = stepId === 'feed' ? '奶粉90ml' : '大便＋偏稀';
    let actual = '';
    if (stepId === 'feed') {
      const labels = { milk: '母乳亲喂', formula: '奶粉', water: '喂水' };
      actual = (labels[record.kind] || '喂养') + (record.ml != null ? record.ml + 'ml' : '');
    } else {
      actual = record.kind === 'pee' ? '小便' : '大便＋' + (record.texture || '未选性状');
    }
    return { title: '本次应记：' + expected, message: `你记录的是${actual}，可撤销后重填。` };
  }

  function removeRecord(id) {
    const records = SharedData.loadStore('yuesao_records', []);
    SharedData.saveStore('yuesao_records', records.filter(r => r.id !== id));
  }

  function reviewObservation() {
    const done = getSteps().find(s => s.id === 'observation').done;
    if (!done) markIssue('observation');
    if (done || getMode() !== 'guided') return null;
    const obs = SharedData.loadStore('yuesao_abnormal_submit', null);
    const actual = obs && obs.obs.length ? obs.obs.join('、') : '无异常';
    return { title: '本次应报：红臀＋照片', message: `你提交的是${actual}，可撤销后重填。` };
  }

  function resetObservation() {
    SharedData.saveStore('yuesao_abnormal_submit', null);
    SharedData.saveStore('yuesao_events_today', []);
    const done = SharedData.loadStore('yuesao_tasks_done', {});
    done.B02 = false;
    done.B03 = false;
    SharedData.saveStore('yuesao_tasks_done', done);
  }

  function goToMissing(stepId) {
    if (stepId === 'observation') { location.href = 'yuesao-abnormal.html'; return; }
    if (stepId === 'tasks') {
      if (getMode() === 'guided') {
        try { sessionStorage.setItem(GUIDE_KEY, 'tasks'); } catch (e) {}
      }
      location.href = 'yuesao-home.html';
      return;
    }
    try { sessionStorage.setItem(ENTRY_KEY, stepId); } catch (e) {}
    location.href = 'yuesao-home.html';
  }

  function consumeMissingEntry() {
    try {
      const value = sessionStorage.getItem(ENTRY_KEY) || '';
      sessionStorage.removeItem(ENTRY_KEY);
      return value;
    } catch (e) { return ''; }
  }

  function getRecordTime(kind) {
    const independent = getMode() === 'independent';
    const times = independent ? { feed: '10:30', diaper: '11:00' } : { feed: '09:20', diaper: '09:35' };
    return times[kind] || '';
  }

  function scenarioDefs() {
    const independent = getMode() === 'independent';
    return [
      {
        id: 'temp', chapter: '开始', name: '记录体温', cta: '去记录', key: '体温',
        scenario: '晨间体温已测，留下结果',
        why: '日报才有今日体温',
        missing: '未录体温，日报会显示“—”。请返回补充。'
      },
      {
        id: 'feed', chapter: '照护中', name: independent ? '记录喂水' : '记录喂奶', cta: '去记录', key: independent ? '30ml水' : '奶粉90ml',
        scenario: independent ? '宝宝喝了30ml水' : '宝宝喝了奶粉90ml',
        why: independent ? '自动汇总次数和水量' : '自动汇总次数和奶量',
        missing: independent ? '喂水30ml未记录，今日水量不完整。' : '奶粉90ml未记录，次数和奶量不完整。'
      },
      {
        id: 'diaper', chapter: '照护中', name: independent ? '记录小便' : '记录大便', cta: '去记录', key: independent ? '小便' : '偏稀',
        scenario: independent ? '宝宝刚小便' : '宝宝大便偏稀',
        why: independent ? '自动汇总今日次数' : '便于持续观察变化',
        missing: independent ? '小便未记录，今日汇总会少一次。' : '偏稀大便未记录，无法持续观察变化。'
      },
      {
        id: 'observation', chapter: '照护中', name: '上报异常', cta: '去上报', key: independent ? '眼部分泌物' : '红臀',
        scenario: independent ? '宝宝有眼部分泌物' : '宝宝有红臀',
        why: '照片帮助督导判断',
        missing: independent ? '眼部分泌物和照片未提交，督导无法及时跟进。' : '红臀和照片未提交，督导无法及时跟进。'
      },
      {
        id: 'tasks', chapter: '照护中', name: '核对任务', cta: '去核对', key: '3项',
        scenario: '核对剩余3项',
        why: '避免日报漏项',
        missing: '任务未完成，日报会显示漏项。'
      },
      {
        id: 'submit', chapter: '收尾', name: '提交日报', cta: '去提交', key: '日报',
        scenario: '核对今天生成的日报',
        why: '提交后不可修改',
        missing: ''
      }
    ];
  }

  function formatScenario(step) {
    if (!step.key) return step.scenario;
    return step.scenario.replace(step.key, '<span class="training-scenario-key">' + step.key + '</span>');
  }

  function getSteps() {
    const records = SharedData.loadStore('yuesao_records', []);
    const vitals = SharedData.loadStore('yuesao_vitals', {
      mom: { am: null, pm: null }, baby: { am: null, pm: null }, worker: { am: null, pm: null }
    });
    const done = SharedData.loadStore('yuesao_tasks_done', {});
    const logStatus = SharedData.loadStore('yuesao_log_status', { submitted: false });
    const babyObs = SharedData.loadStore('yuesao_abnormal_submit', null);
    const events = SharedData.loadStore('yuesao_events_today', []);
    const allTasks = SharedData.TASK_DEFS.flatMap(g => g.items);
    const taskDoneCount = allTasks.filter(item => done[item.id]).length;
    const independent = getMode() === 'independent';
    const expectedObs = independent ? '眼部分泌物' : '红臀';
    const tempDone = target => vitals[target] && (vitals[target].am != null || vitals[target].pm != null);
    const completed = {
      temp: tempDone('mom') || tempDone('baby') || tempDone('worker'),
      feed: independent
        ? records.some(r => r.kind === 'water' && Number(r.ml) === 30)
        : records.some(r => r.kind === 'formula' && Number(r.ml) === 90),
      diaper: independent
        ? records.some(r => r.kind === 'pee')
        : records.some(r => r.kind === 'poop' && r.texture === '稀'),
      observation: !!babyObs && babyObs.obs.includes(expectedObs) && Number(babyObs.photoCount || 0) > 0
        && events.some(e => String(e.title).includes(expectedObs)),
      tasks: taskDoneCount === allTasks.length,
      submit: !!logStatus.submitted
    };
    return scenarioDefs().map(step => Object.assign({}, step, { done: completed[step.id] }));
  }

  function getSnapshot() {
    const records = SharedData.loadStore('yuesao_records', []);
    const done = SharedData.loadStore('yuesao_tasks_done', {});
    const allTasks = SharedData.TASK_DEFS.flatMap(g => g.items);
    const logStatus = SharedData.loadStore('yuesao_log_status', { submitted: false });
    const steps = getSteps();
    return {
      mode: getMode(), steps,
      issues: getIssues(),
      completed: steps.filter(s => s.done).length,
      total: steps.length,
      passed: steps.every(s => s.done),
      feedCount: records.filter(r => ['milk', 'formula', 'water'].includes(r.kind)).length,
      diaperCount: records.filter(r => ['pee', 'poop'].includes(r.kind)).length,
      taskDoneCount: allTasks.filter(item => done[item.id]).length,
      taskTotal: allTasks.length,
      submitted: !!logStatus.submitted,
      submitTime: logStatus.time || ''
    };
  }

  function validateBeforeSubmit() {
    const incomplete = getSteps().filter(s => s.id !== 'submit' && !s.done);
    return { ok: incomplete.length === 0, incomplete };
  }

  function getResultInfo(stepId) {
    const records = SharedData.loadStore('yuesao_records', []);
    const vitals = SharedData.loadStore('yuesao_vitals', { mom: {}, baby: {}, worker: {} });
    const babyObs = SharedData.loadStore('yuesao_abnormal_submit', null);
    const done = SharedData.loadStore('yuesao_tasks_done', {});
    const total = SharedData.TASK_DEFS.flatMap(g => g.items).length;
    const doneCount = Object.keys(done).filter(k => done[k]).length;
    const independent = getMode() === 'independent';
    if (stepId === 'temp') {
      const labels = { mom: '宝妈', baby: '宝宝', worker: '月嫂' };
      const target = Object.keys(labels).find(k => vitals[k] && (vitals[k].am != null || vitals[k].pm != null));
      const value = target ? (vitals[target].am != null ? vitals[target].am : vitals[target].pm) : null;
      return { text: target ? `${labels[target]} ${Number(value).toFixed(1)}°C，已进入日报` : '体温已进入日报' };
    }
    if (stepId === 'feed') {
      const kind = independent ? 'water' : 'formula';
      const list = records.filter(r => r.kind === kind);
      const ml = list.reduce((sum, r) => sum + Number(r.ml || 0), 0);
      return { text: `${independent ? '喂水' : '奶粉'} ${list.length} 次 / ${ml}ml，已汇总` };
    }
    if (stepId === 'diaper') {
      const count = records.filter(r => r.kind === (independent ? 'pee' : 'poop')).length;
      return { text: independent ? `小便 ${count} 次，已汇总` : `大便 ${count} 次，已记录偏稀` };
    }
    if (stepId === 'observation') return { text: `${independent ? '眼部分泌物' : '红臀'}＋${Number(babyObs && babyObs.photoCount || 0)}张照片，已上报` };
    if (stepId === 'tasks') return { text: `今日任务 ${doneCount}/${total}` };
    return { text: '日报已提交，待宝妈确认' };
  }

  function addStyles() {
    if (document.getElementById('training-normal-styles')) return;
    const style = document.createElement('style');
    style.id = 'training-normal-styles';
    style.textContent = `
      .training-normal-bar { position:relative; z-index:2002; flex-shrink:0; background:#26364A; border-bottom:1px solid #1D2939; padding:8px 12px 9px; color:#fff; }
      .training-normal-bar.feedback { background:#146C43; border-bottom-color:#146C43; }
      .training-normal-heading { display:flex; align-items:center; justify-content:space-between; gap:8px; font-size:11px; }
      .training-normal-heading strong { color:rgba(255,255,255,.72); font-weight:500; }
      .training-normal-bar.feedback .training-normal-heading strong { color:rgba(255,255,255,.82); }
      .training-normal-progress-text { color:rgba(255,255,255,.58); }
      .training-normal-progress { height:2px; margin-top:5px; border-radius:2px; background:rgba(255,255,255,.16); overflow:hidden; }
      .training-normal-progress span { display:block; height:100%; border-radius:2px; background:#A9BED1; transition:width .25s; }
      .training-normal-bar.feedback .training-normal-progress span { background:#D1FAE5; }
      .training-normal-mainline { display:flex; align-items:center; justify-content:space-between; gap:8px; min-height:30px; margin-top:5px; }
      .training-normal-current { flex:1; min-width:0; color:#fff; font-size:15px; font-weight:600; line-height:1.4; }
      .training-scenario-key { position:relative; display:inline-block; padding:0 3px; border-radius:3px; background:rgba(255,209,102,.12); color:#FFD166; font-size:16px; font-weight:700; white-space:nowrap; }
      .training-scenario-key::after { content:''; position:absolute; left:0; right:0; bottom:0; height:1px; background:#FFD166; transform:scaleX(1); transform-origin:left center; }
      .training-normal-current.animate-scene { animation:trainingSceneIn .2s ease-out 1; }
      .training-normal-current.animate-scene .training-scenario-key::after { animation:trainingKeyUnderline .3s ease-out .06s 1 both; }
      @keyframes trainingSceneIn { from { opacity:0; transform:translateY(4px); } to { opacity:1; transform:translateY(0); } }
      @keyframes trainingKeyUnderline { from { transform:scaleX(0); } to { transform:scaleX(1); } }
      @media (prefers-reduced-motion: reduce) {
        .training-normal-current.animate-scene,
        .training-normal-current.animate-scene .training-scenario-key::after { animation:none; }
        .training-normal-current.animate-scene .training-scenario-key::after { transform:scaleX(1); }
      }
      .training-normal-summary { display:none; }
      .training-normal-actions { display:flex; align-items:center; gap:3px; margin:0; flex-shrink:0; }
      .training-normal-actions button { min-height:28px; border:0; background:transparent; color:rgba(255,255,255,.76); border-radius:5px; padding:3px 6px; font-size:12px; }
      .training-normal-actions button.primary { flex:none; background:transparent; border-color:transparent; color:#fff; font-weight:600; white-space:nowrap; }
      .training-normal-actions button.icon { width:28px; padding:3px 0; font-size:18px; line-height:20px; }
      .training-normal-actions button.more { width:28px; padding:3px 0; font-size:18px; line-height:20px; }
      .training-normal-sheet-mask { position:fixed; inset:0; z-index:600; background:rgba(0,0,0,.42); }
      .training-normal-sheet { position:absolute; left:0; right:0; bottom:0; max-height:74%; overflow-y:auto; padding:16px 16px calc(18px + env(safe-area-inset-bottom)); border-radius:16px 16px 0 0; background:#fff; }
      .training-normal-sheet-head { display:flex; align-items:center; justify-content:space-between; margin-bottom:8px; font-size:16px; font-weight:600; color:#323233; }
      .training-normal-sheet-close { border:0; background:transparent; color:#969799; font-size:22px; padding:0 4px; }
      .training-normal-step { padding:11px 0; border-bottom:1px solid #f2f3f5; font-size:13px; line-height:1.5; }
      .training-normal-step:last-child { border-bottom:0; }
      .training-normal-step .state { color:#969799; margin-right:7px; }
      .training-normal-step.done .state { color:#07c160; }
      .training-normal-menu-action { display:block; width:100%; padding:14px 4px; border:0; border-bottom:1px solid #f2f3f5; background:#fff; color:#323233; text-align:left; font-size:14px; }
      .training-normal-menu-action.danger { color:#ee0a24; }
      .training-focus-mask { position:fixed; inset:0; z-index:600; pointer-events:none; }
      .training-focus-mask > div { position:absolute; background:rgba(15,23,42,.42); pointer-events:auto; }
      .training-focus-tap { position:fixed; z-index:650; width:34px; height:34px; border:2px solid #ff6b9a; border-radius:50%; pointer-events:none; transform:translate(-50%,-50%); animation:trainingFocusTap 1s ease-out 1 forwards; }
      @keyframes trainingFocusTap { 0% { opacity:.9; scale:.65; } 70% { opacity:.35; scale:1.45; } 100% { opacity:0; scale:1.8; } }
      .training-guide-target { position:relative; z-index:20; border-radius:10px; outline:3px solid #ff6b9a !important; outline-offset:3px; animation:trainingGuidePulse 1.35s infinite; }
      .training-guide-target.training-guide-result { outline-color:#07c160 !important; animation:trainingResultPulse 1.35s infinite; }
      @keyframes trainingGuidePulse { 0%,100% { box-shadow:0 0 0 3px rgba(255,107,154,.16); } 50% { box-shadow:0 0 0 9px rgba(255,107,154,.26); } }
      @keyframes trainingResultPulse { 0%,100% { box-shadow:0 0 0 3px rgba(7,193,96,.12); } 50% { box-shadow:0 0 0 9px rgba(7,193,96,.2); } }
      .training-guide-bubble { position:fixed; z-index:700; width:240px; padding:10px 30px 10px 12px; border-radius:9px; background:#323233; color:#fff; box-shadow:0 5px 18px rgba(0,0,0,.22); font-size:12px; line-height:1.55; }
      .training-guide-bubble.result { background:#08783b; }
      .training-guide-bubble button { position:absolute; right:5px; top:4px; border:0; background:transparent; color:#fff; font-size:19px; padding:2px 5px; }
      .training-guide-why { display:inline-block; margin-top:3px; color:rgba(255,255,255,.72); font-size:11px; }
      .training-inline-hint { margin:0 16px 10px; padding:9px 11px; border-radius:7px; background:#F4F6F8; color:#405A74; font-size:12px; line-height:1.6; }
      .training-page-hint { margin:0 12px 12px; padding:10px 12px; border-radius:8px; background:#F4F6F8; color:#405A74; font-size:12px; line-height:1.6; }
    `;
    document.head.appendChild(style);
  }

  function clearGuide() {
    if (!activeGuide) return;
    activeGuide.target.classList.remove('training-guide-target', 'training-guide-result');
    activeGuide.bubble.remove();
    if (activeGuide.focusMask) activeGuide.focusMask.remove();
    if (activeGuide.tap) activeGuide.tap.remove();
    if (activeGuide.content) activeGuide.content.removeEventListener('scroll', activeGuide.reposition);
    activeGuide = null;
  }

  function consumeFocus(stepId) {
    if (getMode() === 'independent' || !['temp', 'observation', 'submit'].includes(stepId)) return false;
    let seen = {};
    try { seen = JSON.parse(sessionStorage.getItem(FOCUS_KEY) || '{}'); } catch (e) {}
    if (seen[stepId]) return false;
    seen[stepId] = true;
    try { sessionStorage.setItem(FOCUS_KEY, JSON.stringify(seen)); } catch (e) {}
    return true;
  }

  function positionFocusMask() {
    if (!activeGuide || !activeGuide.focusMask) return;
    const shell = document.querySelector('.phone-shell');
    if (!shell) return;
    const rect = activeGuide.target.getBoundingClientRect();
    const shellRect = shell.getBoundingClientRect();
    const pad = 8;
    const left = Math.max(0, rect.left - shellRect.left - pad);
    const top = Math.max(0, rect.top - shellRect.top - pad);
    const right = Math.min(shellRect.width, rect.right - shellRect.left + pad);
    const bottom = Math.min(shellRect.height, rect.bottom - shellRect.top + pad);
    const panels = activeGuide.focusMask.children;
    panels[0].style.cssText = `left:0;top:0;width:100%;height:${top}px`;
    panels[1].style.cssText = `left:0;top:${bottom}px;width:100%;height:${Math.max(0, shellRect.height - bottom)}px`;
    panels[2].style.cssText = `left:0;top:${top}px;width:${left}px;height:${Math.max(0, bottom - top)}px`;
    panels[3].style.cssText = `left:${right}px;top:${top}px;width:${Math.max(0, shellRect.width - right)}px;height:${Math.max(0, bottom - top)}px`;
  }

  function playFocusTap(target) {
    if (!activeGuide || activeGuide.target !== target || !document.contains(target)) return;
    const shell = document.querySelector('.phone-shell');
    const rect = target.getBoundingClientRect();
    const shellRect = shell.getBoundingClientRect();
    const tap = document.createElement('span');
    tap.className = 'training-focus-tap';
    tap.style.left = (rect.left - shellRect.left + rect.width / 2) + 'px';
    tap.style.top = (rect.top - shellRect.top + rect.height / 2) + 'px';
    shell.appendChild(tap);
    activeGuide.tap = tap;
    setTimeout(() => {
      tap.remove();
      if (activeGuide && activeGuide.tap === tap) activeGuide.tap = null;
    }, 1050);
  }

  function positionGuideBubble() {
    if (!activeGuide) return;
    const { target, bubble } = activeGuide;
    const shell = document.querySelector('.phone-shell');
    if (!shell || !document.contains(target)) { clearGuide(); return; }
    const rect = target.getBoundingClientRect();
    const shellRect = shell.getBoundingClientRect();
    const width = 240;
    const left = Math.max(12, Math.min(rect.left - shellRect.left, shellRect.width - width - 12));
    const below = rect.bottom - shellRect.top + 10;
    const bubbleHeight = bubble.offsetHeight || 52;
    const top = below + bubbleHeight + 12 < shellRect.height ? below : Math.max(12, rect.top - shellRect.top - bubbleHeight - 10);
    bubble.style.left = left + 'px';
    bubble.style.top = top + 'px';
    positionFocusMask();
  }

  function highlightTarget(target, text, isResult, focusStepId) {
    if (!target) return;
    clearGuide();
    const useFocus = focusStepId ? consumeFocus(focusStepId) : false;
    const shell = document.querySelector('.phone-shell');
    const bubble = document.createElement('div');
    bubble.className = 'training-guide-bubble' + (isResult ? ' result' : '');
    bubble.innerHTML = `<span>${text}</span><button type="button" aria-label="关闭提示">×</button>`;
    shell.appendChild(bubble);
    bubble.querySelector('button').onclick = clearGuide;
    target.classList.add('training-guide-target');
    if (isResult) target.classList.add('training-guide-result');
    target.addEventListener('click', clearGuide, { once: true });
    const content = document.querySelector('.mobile-content');
    activeGuide = { target, bubble, content, reposition: positionGuideBubble };
    if (useFocus) {
      const focusMask = document.createElement('div');
      focusMask.className = 'training-focus-mask';
      focusMask.innerHTML = '<div></div><div></div><div></div><div></div>';
      [...focusMask.children].forEach(panel => { panel.onclick = clearGuide; });
      shell.appendChild(focusMask);
      activeGuide.focusMask = focusMask;
    }
    if (content) content.addEventListener('scroll', positionGuideBubble, { passive: true });
    positionGuideBubble();
    target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    setTimeout(() => {
      positionGuideBubble();
      if (useFocus) playFocusTap(target);
    }, 380);
  }

  function selectHomeGroup(label, callback) {
    const tab = [...document.querySelectorAll('.van-tab')].find(el => el.textContent.trim().indexOf(label) === 0);
    if (tab && !tab.classList.contains('van-tab--active')) { tab.click(); setTimeout(callback, 180); } else callback();
  }

  function guideOnHome(stepId) {
    const step = getSteps().find(s => s.id === stepId);
    const withWhy = text => text + (step && step.why ? '<br><span class="training-guide-why">' + step.why + '</span>' : '');
    if (stepId === 'temp') { highlightTarget(document.querySelector('.quick-btn.temp'), withWhy('点这里，任选一人录入一次体温'), false, 'temp'); return; }
    if (stepId === 'feed') { highlightTarget(document.querySelector('.quick-btn.feed'), withWhy(getMode() === 'independent' ? '记录喂水30ml' : '记录奶粉90ml')); return; }
    if (stepId === 'diaper') { highlightTarget(document.querySelector('.quick-btn.diaper'), withWhy(getMode() === 'independent' ? '记录一次小便' : '记录一次偏稀大便')); return; }
    if (stepId === 'observation') {
      selectHomeGroup('宝宝', () => {
        const target = [...document.querySelectorAll('.task-row')].find(el => el.textContent.includes('异常观察（13项）'));
        highlightTarget(target, withWhy(getMode() === 'independent' ? '提交眼部分泌物异常和照片' : '提交红臀异常和照片'), false, 'observation');
      });
      return;
    }
    if (stepId === 'tasks') {
      const done = SharedData.loadStore('yuesao_tasks_done', {});
      const labels = { mom: '宝妈', baby: '宝宝', clean: '清洁', meal: '月子餐' };
      const group = SharedData.TASK_DEFS.find(g => g.items.some(item => !done[item.id]));
      if (!group) return;
      selectHomeGroup(labels[group.key], () => highlightTarget(document.querySelector('.task-row:not(.done)'), withWhy('点击圆圈完成；带箭头的项目需进入页面填写')));
      return;
    }
    if (stepId === 'submit') highlightTarget(document.querySelector('.submit-box .van-button'), withWhy('点这里预览日报，核对后确认提交'), false, 'submit');
  }

  function guide(stepId) {
    if (getMode() === 'independent') return;
    clearGuide();
    if (currentFile() !== 'yuesao-home.html') {
      try { sessionStorage.setItem(GUIDE_KEY, stepId); } catch (e) {}
      location.href = 'yuesao-home.html';
      return;
    }
    guideOnHome(stepId);
  }

  function showOperationResult(stepId) {
    const info = getResultInfo(stepId);
    if (stepId === 'submit' && currentFile() === 'yuesao-report.html') {
      highlightTarget(document.querySelector('.rp-tags'), info.text, true);
      return;
    }
    if (currentFile() !== 'yuesao-home.html') return;
    if (stepId === 'feed' || stepId === 'diaper') {
      const target = [...document.querySelectorAll('.flow-entry')].find(el => el.textContent.includes('今日动态'));
      highlightTarget(target, info.text, true);
    } else if (stepId === 'temp' || stepId === 'tasks') {
      highlightTarget(document.querySelector('.ctx-card'), info.text, true);
    }
  }

  function addInlineHint(container, titleSelector, text) {
    const title = container.querySelector(titleSelector);
    if (!title || container.querySelector('.training-inline-hint')) return;
    const hint = document.createElement('div');
    hint.className = 'training-inline-hint';
    hint.textContent = text;
    title.insertAdjacentElement('afterend', hint);
  }

  function injectInlineHints() {
    if (!isActive() || getMode() !== 'guided') return;
    const popupHints = {
      '记一笔 · 喂奶 / 喂水': '选“奶粉”，90ml，保存',
      '记一笔 · 大小便': '选“大便”＋“稀”，保存',
      '记一笔 · 体温': '任选一人，保存一次'
    };
    document.querySelectorAll('.van-popup').forEach(popup => {
      const title = popup.querySelector('.popup-title');
      if (!title) return;
      const text = popupHints[title.textContent.trim()];
      if (text) addInlineHint(popup, '.popup-title', text);
    });
    if (currentFile() === 'yuesao-abnormal.html') {
      const root = document.querySelector('#app > div');
      const firstPanel = root && root.querySelector('.panel');
      if (root && firstPanel && !root.querySelector('.training-page-hint')) {
        const hint = document.createElement('div');
        hint.className = 'training-page-hint';
        hint.textContent = '选“红臀”＋照片，再提交';
        root.insertBefore(hint, firstPanel);
      }
    }
  }

  function mount() {
    if (!isActive() || document.querySelector('.training-normal-bar')) return;
    const shell = document.querySelector('.phone-shell');
    const app = document.getElementById('app');
    if (!shell || !app) return;
    addStyles();
    const bar = document.createElement('section');
    bar.className = 'training-normal-bar';
    shell.insertBefore(bar, app);
    const previousDone = {};
    getSteps().forEach(s => { previousDone[s.id] = s.done; });
    let feedbackId = null;
    let feedbackShownFor = null;
    let feedbackTimer = null;
    let renderedStepId = null;
    let sceneAnimatedFor = null;

    function openSheet(title, content) {
      clearGuide();
      const mask = document.createElement('div');
      mask.className = 'training-normal-sheet-mask';
      mask.innerHTML = `<div class="training-normal-sheet"><div class="training-normal-sheet-head"><span>${title}</span><button type="button" class="training-normal-sheet-close" aria-label="关闭">×</button></div>${content}</div>`;
      shell.appendChild(mask);
      const close = () => mask.remove();
      mask.querySelector('.training-normal-sheet-close').onclick = close;
      mask.addEventListener('click', event => { if (event.target === mask) close(); });
      return { mask, close };
    }

    function openSteps() {
      const steps = getSteps();
      const sheet = openSheet(getMode() === 'independent' ? '独立练习目标' : '今日练习', steps.map((s, i) => `
        <div class="training-normal-step ${s.done ? 'done' : ''}"><span class="state">${s.done ? '已完成' : '未完成'}</span>${i + 1}. ${s.name}</div>`).join(''));
      const next = steps.find(s => !s.done);
      if (getMode() === 'independent' && next) {
        const help = document.createElement('button');
        help.type = 'button';
        help.className = 'training-normal-menu-action';
        help.style.color = '#ff6b9a';
        help.textContent = '查看一次提示';
        help.onclick = () => {
          sheet.close();
          const hints = {
            temp: '首页“体温”，任选一人保存一次',
            feed: '首页“喂奶 / 喂水”，记录喂水30ml',
            diaper: '首页“大小便”，记录一次小便',
            observation: '宝宝任务 → 异常观察，选“眼部分泌物”＋照片',
            tasks: '完成剩余3项关键任务',
            submit: '首页底部预览并提交日报'
          };
          vant.showDialog({ title: next.name, message: hints[next.id] || next.scenario });
        };
        sheet.mask.querySelector('.training-normal-sheet').appendChild(help);
      }
    }

    function resetCase() {
      vant.showConfirmDialog({ title: '重新开始本案例', message: '将清空本次护理日志练习记录，是否继续？' })
        .then(() => {
          if (feedbackTimer) clearTimeout(feedbackTimer);
          clearGuide();
          try { sessionStorage.removeItem(FOCUS_KEY); sessionStorage.removeItem(ISSUE_KEY); } catch (e) {}
          resetData();
          location.reload();
        }).catch(() => {});
    }

    function openMore() {
      const mask = document.createElement('div');
      mask.className = 'training-normal-sheet-mask';
      mask.innerHTML = `<div class="training-normal-sheet"><div class="training-normal-sheet-head"><span>更多操作</span><button type="button" class="training-normal-sheet-close" aria-label="关闭">×</button></div><button type="button" class="training-normal-menu-action danger" data-action="reset">重新开始本案例</button><button type="button" class="training-normal-menu-action" data-action="home">返回培训首页</button></div>`;
      shell.appendChild(mask);
      const close = () => mask.remove();
      mask.querySelector('.training-normal-sheet-close').onclick = close;
      mask.querySelector('[data-action="reset"]').onclick = () => { close(); resetCase(); };
      mask.querySelector('[data-action="home"]').onclick = () => { location.href = PAGE_URL; };
      mask.addEventListener('click', event => { if (event.target === mask) close(); });
    }

    function render() {
      const steps = getSteps();
      const newlyCompleted = steps.find(s => s.done && previousDone[s.id] === false);
      steps.forEach(s => { previousDone[s.id] = s.done; });
      if (newlyCompleted) {
        feedbackId = newlyCompleted.id;
        feedbackShownFor = null;
        clearGuide();
        if (feedbackTimer) clearTimeout(feedbackTimer);
        if (newlyCompleted.id !== 'submit') {
          feedbackTimer = setTimeout(() => {
            feedbackId = null;
            feedbackShownFor = null;
            render();
            if (getMode() === 'guided') {
              const next = getSteps().find(s => !s.done);
              if (next) guide(next.id);
            }
          }, 1500);
        }
      }
      const completed = steps.filter(s => s.done).length;
      const next = steps.find(s => !s.done);
      const feedback = steps.find(s => s.id === feedbackId && s.done);
      const independent = getMode() === 'independent';
      bar.classList.toggle('feedback', !!feedback);
      let heading = independent ? '独立练习' : (next ? next.chapter : '完成');
      let current = independent ? '完成今日记录并提交日报' : (next ? formatScenario(next) : '今日练习已完成');
      if (feedback) {
        heading = feedback.id === 'submit' ? '已完成' : '已记录';
        current = getResultInfo(feedback.id).text;
        if (feedbackShownFor !== feedback.id) {
          feedbackShownFor = feedback.id;
          setTimeout(() => { if (getMode() === 'guided') showOperationResult(feedback.id); }, 80);
        }
      }
      const mainButton = feedback && feedback.id === 'submit'
        ? '<button type="button" class="primary" data-action="main">查看结果 →</button>'
        : (!feedback && (next ? !independent : true)
          ? `<button type="button" class="primary" data-action="main">${next ? next.cta + ' →' : '查看结果 →'}</button>` : '');
      const showActions = !feedback || feedback.id === 'submit';
      const stepsLabel = independent ? '目标' : '步骤';
      const sceneId = !feedback && !independent && next ? next.id : null;
      const animateScene = !!sceneId && renderedStepId !== sceneId && sceneAnimatedFor !== sceneId;
      renderedStepId = sceneId;
      bar.innerHTML = `
        <div class="training-normal-heading"><strong>培训 · ${heading}</strong><span class="training-normal-progress-text">${completed}/${steps.length}</span></div>
        <div class="training-normal-progress"><span style="width:${Math.round(completed / steps.length * 100)}%"></span></div>
        <div class="training-normal-mainline">
          <div class="training-normal-current">${current}</div>
          ${showActions ? '<div class="training-normal-actions">' + mainButton + '<button type="button" class="icon" data-action="steps" aria-label="' + stepsLabel + '" title="' + stepsLabel + '"><i class="van-icon van-icon-orders-o" aria-hidden="true"></i></button><button type="button" class="more" data-action="more" aria-label="更多操作">⋯</button></div>' : ''}
        </div>`;
      if (animateScene) {
        bar.querySelector('.training-normal-current').classList.add('animate-scene');
        sceneAnimatedFor = sceneId;
      }
      const stepsButton = bar.querySelector('[data-action="steps"]');
      if (stepsButton) stepsButton.onclick = openSteps;
      const moreButton = bar.querySelector('[data-action="more"]');
      if (moreButton) moreButton.onclick = openMore;
      const main = bar.querySelector('[data-action="main"]');
      if (main) main.onclick = () => {
        const target = getSteps().find(s => !s.done);
        if (!target) { location.href = PAGE_URL + '?result=' + getMode(); return; }
        guide(target.id);
      };
    }

    window.addEventListener('sharedstorechange', render);
    const observer = new MutationObserver(injectInlineHints);
    observer.observe(document.body, { childList: true, subtree: true });
    render();
    injectInlineHints();
    try {
      const pending = sessionStorage.getItem(GUIDE_KEY);
      if (pending && getMode() === 'guided') {
        sessionStorage.removeItem(GUIDE_KEY);
        setTimeout(() => guide(pending), 400);
      }
    } catch (e) {}
  }

  window.TrainingNormal = {
    isActive, activate, start, getMode, getRecordTime, resetData, getSteps, getSnapshot,
    getResultInfo, validateBeforeSubmit, guide, mount,
    getIssues, markIssue, reviewRecord, removeRecord, reviewObservation, resetObservation,
    goToMissing, consumeMissingEntry
  };
})();
