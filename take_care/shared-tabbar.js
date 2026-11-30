/**
 * 培训版共享移动端布局。
 * 依赖：Vue 3 全局构建、Vant 4。
 */
(function () {
  const file = location.pathname.split('/').pop() || '';
  let trainingActive = false;
  try { trainingActive = sessionStorage.getItem('yuesao_training_normal_active') === '1'; } catch (e) {}
  if (file !== 'yuesao-training.html' && !trainingActive) {
    location.replace('yuesao-training.html');
  }
})();

function createVueApp(rootComponent) {
  const app = Vue.createApp(rootComponent);
  app.use(vant);
  return app;
}

function initMobileLayout(options = {}) {
  if (!createLayoutStructure()) return;
  mountNavBar(options);
}

/** 只移动原 #app 节点，不替换元素或 innerHTML 重建。 */
function createLayoutStructure() {
  if (document.querySelector('.phone-shell')) return true;
  const appDiv = document.getElementById('app');
  if (!appDiv) {
    console.error('[MobileLayout] 未找到 #app 元素');
    return false;
  }
  const parent = appDiv.parentNode;
  const nav = document.createElement('header');
  nav.id = 'mobile-nav';
  appDiv.classList.add('mobile-content');
  const shell = document.createElement('div');
  shell.className = 'phone-shell';
  shell.appendChild(nav);
  shell.appendChild(appDiv);
  parent.appendChild(shell);
  return true;
}

function mountNavBar(options) {
  createVueApp({
    template: `
      <van-nav-bar
        :title="title"
        :left-arrow="showBack"
        :right-text="rightText"
        @click-left="onClickLeft"
        @click-right="onClickRight"
      />
    `,
    setup() {
      const onClickLeft = () => {
        if (!options.showBack) return;
        if (options.backUrl) location.href = options.backUrl;
        else history.back();
      };
      const onClickRight = () => {
        if (options.onClickRight) options.onClickRight();
        else if (options.rightUrl) location.href = options.rightUrl;
      };
      return {
        title: options.title || '页面标题',
        showBack: !!options.showBack,
        rightText: options.rightText || '',
        onClickLeft,
        onClickRight
      };
    }
  }).mount('#mobile-nav');
}

window.MobileLayout = { initMobileLayout, createVueApp };
