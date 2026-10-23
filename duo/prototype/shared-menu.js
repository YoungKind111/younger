/**
 * 共享菜单组件 - 一处修改，全局生效
 *
 * 依赖（需在本文件之前引入）：
 *   - Vue 3 全局构建（vue.global.prod.js）
 *   - Element Plus（index.full.min.js）+ 中文语言包（zh-cn.min.js）
 *   - @element-plus/icons-vue（index.iife.min.js）
 */

// ==================== 菜单配置 ====================
const MENU_CONFIG = {
    'logo': '多主体结算后台',
    'groups': [
      {
        'title': '结算管理',
        'items': [
          {
            'id': 'settlement-list',
            'name': '结算单',
            'icon': 'Money',
            'url': 'settlement-list.html'
          },
          {
            'id': 'payment-register',
            'name': '收款管理',
            'icon': 'Wallet',
            'url': 'payment-register.html'
          },
          {
            'id': 'refund-aftersales',
            'name': '退款管理',
            'icon': 'RefreshLeft',
            'url': 'refund-aftersales.html'
          }
        ]
      },
      {
        'title': '订单管理',
        'items': [
          {
            'id': 'order-manage',
            'name': '订单管理',
            'icon': 'List',
            'url': 'order-manage.html'
          },
          {
            'id': 'schedule-manage',
            'name': '排期表',
            'icon': 'Calendar',
            'url': 'schedule-manage.html'
          }
        ]
      },
      {
        'title': '合同管理',
        'items': [
          {
            'id': 'contract-manage',
            'name': '服务合同',
            'icon': 'Document',
            'url': 'contract-manage.html'
          },
          {
            'id': 'contract-template',
            'name': '合同模板库',
            'icon': 'Collection',
            'url': 'contract-template.html'
          }
        ]
      },
      {
        'title': '基础配置',
        'items': [
          {
            'id': 'entity-config',
            'name': '主体配置',
            'icon': 'OfficeBuilding',
            'url': 'entity-config.html'
          },
          {
            'id': 'product-package',
            'name': '产品管理',
            'icon': 'Goods',
            'url': 'product-package.html'
          }
        ]
      },
      {
        'title': '人员管理',
        'items': [
          {
            'id': 'lead-manage',
            'name': '客户线索',
            'icon': 'Promotion',
            'url': 'lead-manage.html'
          },
          {
            'id': 'customer-manage',
            'name': '客户管理',
            'icon': 'User',
            'url': 'customer-manage.html'
          },
          {
            'id': 'yuesao-manage',
            'name': '护理人员',
            'icon': 'User',
            'url': 'yuesao-manage.html'
          },
          {
            'id': 'referrer-customer',
            'name': '推荐人管理（客户）',
            'icon': 'Share',
            'url': 'referrer-customer.html'
          },
          {
            'id': 'referrer-staff',
            'name': '推荐人管理（护理）',
            'icon': 'Share',
            'url': 'referrer-staff.html'
          }
        ]
      }
    ]
  };

/**
 * 创建 Vue 应用：统一注册 Element Plus（含中文语言包）和全部图标。
 */
function createVueApp(rootComponent) {
  const app = Vue.createApp(rootComponent);
  app.use(ElementPlus, { locale: ElementPlusLocaleZhCn });
  for (const [name, component] of Object.entries(ElementPlusIconsVue)) {
    app.component(name, component);
  }
  return app;
}

/**
 * 初始化页面布局
 * @param {string} activeMenuId - 当前激活的菜单ID
 * @param {Object} headerOptions - 顶部导航配置 { title, breadcrumb }
 */
function initPageLayout(activeMenuId, headerOptions = {}) {
  if (!createLayoutStructure()) return;
  mountSideMenu(activeMenuId);
  mountTopHeader(headerOptions);
}

/**
 * 创建页面布局结构
 * ⚠️ 核心规则：只移动 #app 节点的位置并追加 class，绝不替换元素或 innerHTML 重建。
 */
function createLayoutStructure() {
  if (document.querySelector('.app-container')) return true;

  const appDiv = document.getElementById('app');
  if (!appDiv) {
    console.error('[SharedMenu] 未找到 #app 元素');
    return false;
  }

  const parent = appDiv.parentNode;

  const sidebar = document.createElement('aside');
  sidebar.className = 'app-sidebar';
  sidebar.id = 'side-menu';

  const header = document.createElement('header');
  header.className = 'app-header';
  header.id = 'top-header';

  const appMain = document.createElement('div');
  appMain.className = 'app-main';

  appDiv.classList.add('app-content');

  appMain.appendChild(header);
  appMain.appendChild(appDiv);

  const container = document.createElement('div');
  container.className = 'app-container';
  container.appendChild(sidebar);
  container.appendChild(appMain);
  parent.appendChild(container);
  return true;
}

/**
 * 挂载侧边菜单（独立的迷你 Vue 应用）
 */
function mountSideMenu(activeId) {
  createVueApp({
    template: `
      <div class="app-logo">${MENU_CONFIG.logo}</div>
      <div v-for="group in groups" :key="group.title" class="menu-group">
        <div class="menu-group-title">{{ group.title }}</div>
        <a v-for="item in group.items" :key="item.id"
           :href="item.url"
           class="menu-item"
           :class="{ active: item.id === activeId }">
          <el-icon :size="16"><component :is="item.icon" /></el-icon>
          <span>{{ item.name }}</span>
        </a>
      </div>
    `,
    setup() {
      return { groups: MENU_CONFIG.groups, activeId };
    }
  }).mount('#side-menu');
}

/**
 * 挂载顶部导航（含移动端汉堡按钮）
 */
function mountTopHeader(options = {}) {
  const { title = '页面标题', breadcrumb = '' } = options;
  createVueApp({
    template: `
      <div class="header-left">
        <el-icon class="menu-toggle" :size="20" @click="toggleSidebar"><Expand /></el-icon>
        <div>
          <div class="header-title">${title}</div>
          <div v-if="breadcrumb" class="header-breadcrumb" v-html="breadcrumb"></div>
        </div>
      </div>
      <div class="header-right">
        <el-icon :size="18"><Bell /></el-icon>
        <span class="header-user">管理员</span>
      </div>
    `,
    setup() {
      const toggleSidebar = () => {
        document.querySelector('.app-container').classList.toggle('sidebar-open');
      };
      return { breadcrumb, toggleSidebar };
    }
  }).mount('#top-header');
}

window.SharedMenu = {
  MENU_CONFIG,
  initPageLayout,
  createVueApp
};
