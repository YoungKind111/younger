/**
 * 全站唯一可信数据源：客户档案 + 订单（含收款/退款/孕产带出信息）+ 服务合同 + 护理人员档案
 *
 * 设计目的：order-manage / customer-manage / yuesao-manage 等页面不再各自硬编码同一批实体，
 * 统一从本模块派生，杜绝跨页漂移（金额/主体/客户/收款/人员手机号对不上）。
 *
 * 口径（见《订单-字段.md》《客户档案-字段.md》《护理人员-字段.md》与《核心实体关系与状态联动分析.md》§2、§7）：
 *  - 客户档案（CUSTOMERS）= 客户编号/身份/联系/证件四件套/常住地址/紧急联系人/归属销售/来源渠道/推荐人，跨订单复用；
 *    「客户状态」按名下订单实时派生，不落手填字段。
 *  - 订单（ORDERS）= 单次交易：客户外键/业务/规格/天数/金额（含折扣）/签约主体/收款/退款/合同/排期，
 *    以及月嫂（孕产）、育婴师（宝宝与照护）、养老（被照护人）三套业务专属字段；变更记录只留痕、不走审批。
 *  - 服务合同（CONTRACTS）= 签署方/签署记录/状态与取消留痕；订单里的合同摘要与合同首签时间由合同记录派生，
 *    合同详情的关联收款直接取订单 payments/refunds，不另存一份。
 *  - 护理人员（STAFF）= 人级公共字段 + 按岗位的档案（一岗一份）；手机号是护理线索佣金的关联键，
 *    用工模式与推荐人跟岗位走（人级保留默认值作回落）；合同丙方证件号、排期表人员行与订单档期行的人员标签
 *    都从这一份派生。
 *  - 渠道：动态支付码=易宝(参与分账)，银行转账=线下(不参与)。
 *  - 合同金额=订单应收；新生儿仅订单留档、不进合同。
 *
 * 各页面通过 builder 取「自己视图所需形状」的深拷贝；客户/订单/护理人员的页面增删改是会话级 demo，
 * 服务合同通过 upsertContract / removeContract / signContractEffects 回写本模块并持久化。
 */
window.SharedData = (function () {
  const deep = (x) => JSON.parse(JSON.stringify(x));
  // ==================== 客户档案（甲方 · 唯一源） ====================
  const CUSTOMERS = [
    {
      "id": 1,
      "name": "张三",
      "phone": "138****5678",
      "dept": "华东销售部",
      "consultant": "林晓",
      "createdAt": "2026-08-15 10:30",
      "idType": "身份证",
      "idNumber": "310101199003074521",
      "partyRel": "本人",
      "homeAddr": "上海市长宁区仙霞路 500 号 301",
      "emergName": "李强",
      "emergRel": "配偶",
      "emergPhone": "13901012233",
      "code": "KH-00001",
      "idUntil": "2030-12-31",
      "source": "转介绍",
      "stage": "成交(已签约)",
      "referrer": "覃静欣",
      "remark": "老客转介绍，第二胎，指定要带过双胎、夜间能起来护理的月嫂。",
      "wecomExternalId": "wmQyCeDgAA3m4n5o6p7q8r",
      "wecomBindAt": "2026-09-01 14:00",
      "authPhone": "138****5678",
      "openid": "oX7dG5bK2mN9pQ4rS8tU1vW3",
      "unionid": "uN9kL2mP5qR8sT1vW4xY7zA0",
      "follows": [
        {
          "time": "2026-08-15 10:30",
          "way": "电话",
          "by": "林晓",
          "content": "首次咨询月嫂，预产期 9 月初，希望住家服务。",
          "next": "2026-08-18"
        },
        {
          "time": "2026-08-18 14:00",
          "way": "微信",
          "by": "林晓",
          "content": "已发 Y4 套餐与合同草案，客户确认档期。",
          "next": ""
        },
        {
          "time": "2026-09-01 10:00",
          "way": "面谈",
          "by": "林晓",
          "content": "到店签三方合同并支付定金，安排 9 月 5 日上户。",
          "next": ""
        }
      ]
    },
    {
      "id": 2,
      "name": "李四",
      "phone": "139****1234",
      "dept": "华南销售部",
      "consultant": "陈昊",
      "createdAt": "2026-08-28 14:20",
      "idType": "身份证",
      "idNumber": "440103198812054126",
      "partyRel": "本人",
      "homeAddr": "广东省广州市天河区体育西路 191 号 1502",
      "emergName": "周敏",
      "emergRel": "父母",
      "emergPhone": "13802003344",
      "code": "KH-00002",
      "idUntil": "2031-06-30",
      "source": "抖音",
      "stage": "成交(已签约)",
      "referrer": "陈欣欣",
      "remark": "抖音来的，重点问价格与节假日加收，签约前对比了两家。",
      "follows": [
        {
          "time": "2026-08-28 14:20",
          "way": "电话",
          "by": "陈昊",
          "content": "双胎客户，需两名护理人员轮班，确认 S5 套餐。",
          "next": ""
        },
        {
          "time": "2026-09-10 09:30",
          "way": "微信",
          "by": "陈昊",
          "content": "客户反馈服务顺利，提醒尾款支付。",
          "next": ""
        }
      ]
    },
    {
      "id": 3,
      "name": "王五",
      "phone": "137****8888",
      "dept": "华东销售部",
      "consultant": "林晓",
      "createdAt": "2026-08-20 09:15",
      "idType": "身份证",
      "idNumber": "310104199205113328",
      "partyRel": "配偶",
      "homeAddr": "上海市静安区共和新路 366 号 802",
      "emergName": "王玉",
      "emergRel": "配偶",
      "emergPhone": "13703004455",
      "code": "KH-00003",
      "idUntil": "2029-09-30",
      "source": "小红书",
      "stage": "成交(已签约)",
      "referrer": "梁慧芳",
      "remark": "小红书咨询，婆婆同行把关、决策偏慢，合同与报价要提前发。",
      "follows": [
        {
          "time": "2026-08-20 09:15",
          "way": "到店",
          "by": "林晓",
          "content": "老客户复购，确认 26 天住家服务与上户时间。",
          "next": ""
        }
      ]
    },
    {
      "id": 4,
      "name": "陈六",
      "phone": "136****9999",
      "dept": "华南销售部",
      "consultant": "黄敏",
      "createdAt": "2026-08-15 16:40",
      "idType": "身份证",
      "idNumber": "440301199507224530",
      "partyRel": "本人",
      "homeAddr": "广东省深圳市福田区益田路 5020 号 2603",
      "emergName": "陈刚",
      "emergRel": "父母",
      "emergPhone": "13604005566",
      "code": "KH-00004",
      "idUntil": "2028-11-30",
      "source": "门店自然到访",
      "stage": "促单",
      "referrer": "黄佩琪",
      "remark": "到店咨询，看重本地月嫂与月子餐，要求面试两位再定。"
    },
    {
      "id": 5,
      "name": "刘七",
      "phone": "135****7777",
      "dept": "华东销售部",
      "consultant": "孙倩",
      "createdAt": "2026-08-10 11:00",
      "idType": "身份证",
      "idNumber": "31011019860130121X",
      "partyRel": "其他",
      "homeAddr": "上海市杨浦区四平路 1200 号 601",
      "emergName": "孙丽",
      "emergRel": "亲属",
      "emergPhone": "13505006677",
      "code": "KH-00005",
      "idUntil": "2030-04-30",
      "source": "渠道合作",
      "stage": "匹配",
      "referrer": "吴少茉",
      "remark": "渠道合作介绍，家里老人半失能、需夜间陪护，优先有养老护理员证的。"
    },
    {
      "id": 6,
      "name": "赵八",
      "phone": "133****6666",
      "dept": "华东销售部",
      "consultant": "林晓",
      "createdAt": "2026-08-05 15:30",
      "idType": "身份证",
      "idNumber": "310115199408162935",
      "partyRel": "本人",
      "homeAddr": "上海市浦东新区张杨路 800 弄 15 号 902",
      "emergName": "赵磊",
      "emergRel": "配偶",
      "emergPhone": "13406007788",
      "code": "KH-00006",
      "idUntil": "2029-12-31",
      "source": "电话外呼",
      "stage": "对比&考虑",
      "referrer": "",
      "remark": "外呼名单里的客户，说再考虑，跟进节奏放轻、每月一次即可。"
    },
    {
      "id": 7,
      "name": "周九",
      "phone": "132****5555",
      "dept": "华南销售部",
      "consultant": "陈昊",
      "createdAt": "2026-09-12 10:00",
      "idType": "身份证",
      "idNumber": "440104199701233456",
      "partyRel": "本人",
      "homeAddr": "广东省广州市海珠区新港东路 1000 号 1704",
      "emergName": "周立",
      "emergRel": "配偶",
      "emergPhone": "13922001122",
      "code": "KH-00007",
      "idUntil": "2031-08-31",
      "source": "妈妈群",
      "stage": "信任基础",
      "referrer": "",
      "remark": "妈妈群转介绍，双胎，反复问早产护理与夜间带睡怎么安排。"
    },
    {
      "id": 8,
      "name": "吴十",
      "phone": "131****4444",
      "dept": "华南销售部",
      "consultant": "黄敏",
      "createdAt": "2026-09-14 14:30",
      "idType": "身份证",
      "idNumber": "440106200006098877",
      "partyRel": "亲属",
      "homeAddr": "广东省广州市白云区机场路 60 号 3 栋 502",
      "emergName": "吴建",
      "emergRel": "父母",
      "emergPhone": "13208009900",
      "code": "KH-00008",
      "idUntil": "2032-02-28",
      "source": "小红书",
      "stage": "黄单",
      "referrer": "",
      "remark": "小红书来询，预算有限，先按 Y4 档位报价、有合适人选再谈。"
    },
    {
      "id": 9,
      "name": "郑一",
      "phone": "130****3333",
      "dept": "华东销售部",
      "consultant": "林晓",
      "createdAt": "2026-09-16 09:00",
      "idType": "身份证",
      "idNumber": "440105199005064321",
      "partyRel": "本人",
      "homeAddr": "广东省广州市越秀区东风东路 765 号 1201",
      "emergName": "郑建军",
      "emergRel": "配偶",
      "emergPhone": "13701020304",
      "code": "KH-00009",
      "idUntil": "2031-05-19",
      "source": "小红书",
      "stage": "放弃&转交",
      "referrer": "陈欣欣",
      "remark": "咨询两次后转交，客户说已选别家，暂不跟进。",
      "leadNo": "XS20260820008"
    },
    {
      "id": 10,
      "name": "孙二",
      "phone": "138****2222",
      "dept": "华东销售部",
      "consultant": "孙倩",
      "createdAt": "2026-08-18 09:00",
      "idType": "身份证",
      "idNumber": "310107198409122043",
      "partyRel": "本人",
      "homeAddr": "上海市普陀区曹杨路 888 号 1203",
      "emergName": "孙明",
      "emergRel": "亲属",
      "emergPhone": "13802220011",
      "code": "KH-00010",
      "idUntil": "2029-05-31",
      "source": "转介绍",
      "stage": "无效客户",
      "referrer": "",
      "remark": "转介绍来的，宝宝月龄偏大、家里已自行安排，本轮未成交。"
    },
    {
      "id": 11,
      "name": "陈五",
      "phone": "134****8899",
      "dept": "华南销售部",
      "consultant": "黄敏",
      "createdAt": "2026-09-05 14:00",
      "idType": "身份证",
      "idNumber": "440605199311204128",
      "partyRel": "本人",
      "homeAddr": "广东省佛山市南海区桂澜中路 18 号 1203",
      "emergName": "陈静",
      "emergRel": "亲属",
      "emergPhone": "13507571234",
      "code": "KH-00011",
      "idUntil": "2031-01-31",
      "source": "转介绍",
      "stage": "成交(已签约)",
      "referrer": "曹佳敏",
      "remark": "老客户推荐，已签意向，要求国庆后上户、能接受住家 26 天。",
      "leadNo": "XS20260812009"
    }
  ];

  // ==================== 推荐人（客户侧 · 唯一源） ====================
  // 客户档案的「推荐人」只读派生：按成功签约客户姓名匹配这里的 signCustomers，不另存一份。
  const EMPTY_BANK = { bank: '-', branch: '-', account: '-', accountName: '-', idcard: '-' };
  const REFERRER_SEED = [
    { id: 1, name: '洪志聪', phone: '139****2210', type: '老客户', totalCommission: 0, pendingCommission: 0, refCount: 0, signCount: 0, historyOrders: 0, walletOpened: false, bank: { ...EMPTY_BANK }, signCustomers: [] },
    { id: 2, name: '曹佳敏', phone: '137****8801', type: '老客户', totalCommission: 0, pendingCommission: 200, refCount: 1, signCount: 1, historyOrders: 1, walletOpened: false, bank: { ...EMPTY_BANK }, signCustomers: [{ date: '2026-09-05', customer: '陈五', phone: '+86134****8899', pkg: '月嫂服务 · Y4级别' }] },
    { id: 3, name: '陈敏', phone: '135****6612', type: '老客户', totalCommission: 0, pendingCommission: 0, refCount: 1, signCount: 0, historyOrders: 0, walletOpened: false, bank: { ...EMPTY_BANK }, signCustomers: [] },
    { id: 4, name: '覃静欣', phone: '155****7334', type: '老客户', totalCommission: 400, pendingCommission: 0, refCount: 2, signCount: 2, historyOrders: 2, walletOpened: true,
      bank: { bank: '建设银行', branch: '广州宝业路支行', account: '6217003320079246685', accountName: '覃静欣', idcard: '440***********2189' },
      signCustomers: [
        { date: '2026-09-05', customer: '杨诗韵', phone: '+86135****4513', pkg: 'S5 S5个性定制' },
        { date: '2026-08-15', customer: '张三', phone: '+86138****5678', pkg: '月嫂服务 · Y4级别' }
      ] },
    { id: 5, name: '包运芳', phone: '132****7708', type: '月嫂', totalCommission: 0, pendingCommission: 0, refCount: 1, signCount: 1, historyOrders: 1, walletOpened: false, bank: { ...EMPTY_BANK },
      signCustomers: [ { date: '2026-09-16', customer: '吴婷', phone: '+86133****9900', pkg: 'Y5 Y5尊享月子' } ] },
    { id: 6, name: '陈欣欣', phone: '131****2453', type: '老客户', totalCommission: 445, pendingCommission: 445, refCount: 2, signCount: 4, historyOrders: 4, walletOpened: false, bank: { ...EMPTY_BANK },
      signCustomers: [
        { date: '2026-09-23', customer: '李嘉露', phone: '+86139****1102', pkg: 'Y4 Y4月子好帮手' },
        { date: '2026-09-23', customer: '徐夏瑶', phone: '+86137****2203', pkg: 'Y4 Y4月子好帮手' },
        { date: '2026-09-17', customer: '张盼', phone: '+86136****3304', pkg: 'Y5 Y5尊享月子' },
        { date: '2026-08-28', customer: '李四', phone: '+86139****1234', pkg: '月嫂服务 · S5级别' }
      ] },
    { id: 7, name: '吴少茉', phone: '136****5506', type: '月嫂', totalCommission: 0, pendingCommission: 0, refCount: 3, signCount: 3, historyOrders: 3, walletOpened: false, bank: { ...EMPTY_BANK },
      signCustomers: [
        { date: '2026-09-14', customer: '江涛', phone: '+86138****4405', pkg: 'Y5 Y5尊享月子' },
        { date: '2026-08-20', customer: '郑洁', phone: '+86132****5506', pkg: 'Y4 Y4月子好帮手' },
        { date: '2026-08-10', customer: '刘七', phone: '+86135****7777', pkg: '养老护工服务 · 标准级' }
      ] },
    { id: 8, name: '梁慧芳', phone: '158****6938', type: '老客户', totalCommission: 400, pendingCommission: 0, refCount: 2, signCount: 2, historyOrders: 2, walletOpened: true, bank: { ...EMPTY_BANK },
      signCustomers: [
        { date: '2026-09-18', customer: '孙美', phone: '+86135****6607', pkg: 'Y4 Y4月子好帮手' },
        { date: '2026-08-20', customer: '王五', phone: '+86137****8888', pkg: '月嫂服务 · Y4级别' }
      ] },
    { id: 9, name: '林恩桐', phone: '138****9902', type: '老客户', totalCommission: 0, pendingCommission: 0, refCount: 1, signCount: 0, historyOrders: 0, walletOpened: false, bank: { ...EMPTY_BANK }, signCustomers: [] },
    { id: 10, name: '黄佩琪', phone: '135****6248', type: '老客户', totalCommission: 200, pendingCommission: 0, refCount: 2, signCount: 2, historyOrders: 2, walletOpened: true, bank: { ...EMPTY_BANK },
      signCustomers: [
        { date: '2026-09-22', customer: '梁文蔚', phone: '+86131****7708', pkg: 'Y4 Y4月子好帮手' },
        { date: '2026-08-15', customer: '陈六', phone: '+86136****9999', pkg: '月嫂服务 · S6级别' }
      ] }
  ];
  const REFERRER_SEED_VER = '2026-10-23a';
  const referrerStore = (typeof SharedStore !== 'undefined') ? SharedStore : null;
  const storedReferrers = referrerStore ? referrerStore.loadStore('ymReferrers', null) : null;
  const REFERRERS = (storedReferrers && storedReferrers.ver === REFERRER_SEED_VER && Array.isArray(storedReferrers.list)) ? storedReferrers.list : deep(REFERRER_SEED);
  if (referrerStore) referrerStore.saveStore('ymReferrers', { ver: REFERRER_SEED_VER, list: REFERRERS });
  const referrerCustomers = () => clone(REFERRERS);
  const upsertReferrer = (obj) => {
    const i = REFERRERS.findIndex(r => r.id === obj.id);
    if (i > -1) REFERRERS[i] = deep(obj); else REFERRERS.push(deep(obj));
    if (referrerStore) referrerStore.saveStore('ymReferrers', { ver: REFERRER_SEED_VER, list: REFERRERS });
    return deep(obj);
  };
  const referrerOfCustomer = (customerName) => {
    const r = REFERRERS.find(x => (x.signCustomers || []).some(c => c.customer === customerName));
    return r ? r.name : '';
  };

  // ==================== 订单（含收款/退款/合同/排期/孕产带出 · 唯一源） ====================
    const ORDERS = [
      {
        "id": 1,
        "orderNo": "DD20260901003",
        "customer": "张三",
        "customerPhone": "138****5678",
        "entity": "上海XX家政有限公司",
        "biz": "月嫂",
        "pkg": "月嫂服务 · Y4级别",
        "days": 26,
        "pkgAmount": 15600,
        "holidayAmount": 0,
        "amount": 15600,
        "paid": 3500,
        "status": "服务中",
        "createdAt": "2026-09-01 10:30",
        "period": "2026-09-05 ~ 2026-10-01（26天）",
        "contractNo": "HT20260901003",
        "receiptNo": "SK20260901012",
        "settleNo": "JS20260915001",
        "addrSame": "是",
        "address": "上海市长宁区仙霞路 500 号 301",
        "dueDate": "2026-09-03",
        "twinType": "单胎",
        "twinOrder": "一胎",
        "twinA": "",
        "twinB": "",
        "babyName": "张小满",
        "babyBirth": "2026-09-04",
        "babyGender": "男",
        "startDate": "2026-09-05",
        "caregiver": "刘桂芳",
        "caregiverIdNo": "340102198003152246",
        "suppContent": "夜间由产妇自行哺乳，护理人员负责婴儿日常照护。",
        "payments": [
          {
            "amount": 500,
            "time": "2026-08-25 09:00",
            "type": "预售金",
            "method": "银行转账",
            "payNo": "SK20260825001"
          },
          {
            "amount": 3000,
            "time": "2026-09-01 10:30",
            "type": "定金",
            "method": "动态支付码",
            "payNo": "SK20260901012"
          }
        ],
        "refunds": [],
        "contracts": [
          {
            "code": "HT20260901003",
            "tpl": "月嫂服务三方合同",
            "status": "完成",
            "signedAt": "2026-09-01 10:30"
          }
        ],
        "schedule": {
          "id": "DD20260901003-2",
          "staffId": 1,
          "staffName": "刘桂芳",
          "biz": "月嫂",
          "jobSnapshot": "月嫂",
          "levelSnapshot": "Y7",
          "status": "serving",
          "period": "2026-09-15 ~ 2026-09-30",
          "startDate": "2026-09-15",
          "endDate": "2026-09-30",
          "days": 16,
          "lockTime": "2026-08-28 10:00",
          "bookTime": "2026-09-01 10:30",
          "startServiceTime": "2026-09-15 08:00",
          "isActive": true
        },
        "schedules": [
          {
            "id": "DD20260901003-1",
            "staffId": 2,
            "staffName": "陈秀英",
            "biz": "月嫂",
            "jobSnapshot": "月嫂",
            "levelSnapshot": "Y5",
            "status": "completed",
            "period": "2026-09-05 ~ 2026-09-14",
            "startDate": "2026-09-05",
            "endDate": "2026-09-14",
            "days": 10,
            "lockTime": "2026-08-28 10:00",
            "bookTime": "2026-09-01 10:30",
            "startServiceTime": "2026-09-05 08:00",
            "completeTime": "2026-09-14 18:00",
            "isActive": false
          },
          {
            "id": "DD20260901003-2",
            "staffId": 1,
            "staffName": "刘桂芳",
            "biz": "月嫂",
            "jobSnapshot": "月嫂",
            "levelSnapshot": "Y7",
            "status": "serving",
            "period": "2026-09-15 ~ 2026-09-30",
            "startDate": "2026-09-15",
            "endDate": "2026-09-30",
            "days": 16,
            "lockTime": "2026-08-28 10:00",
            "bookTime": "2026-09-01 10:30",
            "startServiceTime": "2026-09-15 08:00",
            "isActive": true
          }
        ],
        "stayHome": "是",
        "servicePeriod": "住家",
        "servicePlace": "居家",
        "remark": "客户要求月嫂住家、夜间单独带睡，月子餐按顿做，不加辛辣。",
        "customerId": 1,
        "discount": 100,
        "changes": [],
        "cancelReason": "",
        "cancelledBy": "",
        "cancelledAt": ""
      },
      {
        "id": 2,
        "orderNo": "DD20260828011",
        "customer": "李四",
        "customerPhone": "139****1234",
        "entity": "广州YY家政服务有限公司",
        "biz": "月嫂",
        "pkg": "月嫂服务 · S5级别",
        "days": 42,
        "pkgAmount": 22386,
        "holidayAmount": 4152,
        "amount": 26538,
        "paid": 24000,
        "status": "服务完成",
        "createdAt": "2026-08-28 14:20",
        "period": "2026-08-28 ~ 2026-10-08（42天）",
        "contractNo": "HT20260828011",
        "receiptNo": "SK20260828009",
        "settleNo": "JS20260915008",
        "addrSame": "否",
        "address": "深圳市南山区文心五路 8 号 2601",
        "dueDate": "2026-08-26",
        "twinType": "双胎",
        "twinOrder": "一胎",
        "twinA": "S5",
        "twinB": "Y4",
        "babyName": "李大双",
        "babyBirth": "2026-08-27",
        "babyGender": "男",
        "startDate": "2026-08-28",
        "caregiver": "陈秀英",
        "caregiverIdNo": "440104198707223364",
        "suppContent": "双胎按 A+B 套餐合并计价，需两名护理人员轮班。",
        "payments": [
          {
            "amount": 20000,
            "time": "2026-08-28 14:20",
            "type": "定金",
            "method": "动态支付码",
            "payNo": "SK20260828009"
          },
          {
            "amount": 4000,
            "time": "2026-09-15 10:00",
            "type": "合同金",
            "method": "银行转账",
            "payNo": "SK20260915003"
          }
        ],
        "refunds": [],
        "contracts": [
          {
            "code": "HT20260828011",
            "tpl": "月嫂服务三方合同",
            "status": "完成",
            "signedAt": "2026-08-28 14:20"
          }
        ],
        "schedule": {
          "staffId": 2,
          "staffName": "陈秀英",
          "status": "completed",
          "period": "2026-08-28 ~ 2026-10-08",
          "bookTime": "2026-08-28 14:20",
          "endDate": "2026-10-08"
        },
        "stayHome": "是",
        "servicePeriod": "住家",
        "servicePlace": "居家",
        "remark": "双胎单，需两名护理人员配合，已提前沟通过交接方式。",
        "customerId": 2,
        "discount": 100,
        "changes": [
          {
            "type": "金额变更",
            "time": "2026-08-24 09:40",
            "operator": "销售-林晓",
            "reason": "双胎单升级为更长档期，客户同意补差价",
            "rows": [
              {
                "label": "产品/规格",
                "before": "月嫂服务 · Y4级别",
                "after": "月嫂服务 · S5级别"
              },
              {
                "label": "服务天数",
                "before": "26天",
                "after": "42天"
              }
            ]
          }
        ],
        "cancelReason": "",
        "cancelledBy": "",
        "cancelledAt": ""
      },
      {
        "id": 3,
        "orderNo": "DD20260820005",
        "customer": "王五",
        "customerPhone": "137****8888",
        "entity": "上海XX家政有限公司",
        "biz": "月嫂",
        "pkg": "月嫂服务 · Y4级别",
        "days": 26,
        "pkgAmount": 15600,
        "holidayAmount": 0,
        "amount": 15600,
        "paid": 15600,
        "status": "服务完成",
        "createdAt": "2026-08-20 09:15",
        "period": "2026-08-25 ~ 2026-09-20（26天）",
        "contractNo": "HT20260820005",
        "receiptNo": "SK20260914021",
        "settleNo": "JS20260915010",
        "addrSame": "是",
        "address": "上海市静安区共和新路 366 号 802",
        "dueDate": "2026-08-18",
        "twinType": "单胎",
        "twinOrder": "二胎",
        "twinA": "",
        "twinB": "",
        "babyName": "王金宝",
        "babyBirth": "2026-08-19",
        "babyGender": "女",
        "startDate": "2026-08-20",
        "caregiver": "王春梅",
        "caregiverIdNo": "320102198505123347",
        "suppContent": "不负责大宝接送，只做陪伴与辅食；家里宠物可隔离。",
        "payments": [
          {
            "amount": 15600,
            "time": "2026-08-20 09:15",
            "type": "合同金",
            "method": "动态支付码",
            "payNo": "SK20260914021"
          }
        ],
        "refunds": [],
        "contracts": [
          {
            "code": "HT20260820005",
            "tpl": "月嫂服务三方合同",
            "status": "完成",
            "signedAt": "2026-08-20 09:15"
          }
        ],
        "schedule": {
          "staffId": 3,
          "depositStatus": "已退",
          "staffName": "王春梅",
          "status": "completed",
          "period": "2026-08-25 ~ 2026-09-20",
          "bookTime": "2026-08-20 09:15",
          "endDate": "2026-09-20"
        },
        "stayHome": "是",
        "servicePeriod": "住家",
        "servicePlace": "居家",
        "remark": "客户是二胎，大宝 3 岁，白天需兼顾接送与陪玩。",
        "customerId": 3,
        "discount": 100,
        "changes": [],
        "cancelReason": "",
        "cancelledBy": "",
        "cancelledAt": ""
      },
      {
        "id": 4,
        "orderNo": "DD20260815009",
        "customer": "陈六",
        "customerPhone": "136****9999",
        "entity": "广州YY家政服务有限公司",
        "biz": "月嫂",
        "pkg": "月嫂服务 · S6级别",
        "days": 42,
        "pkgAmount": 24486,
        "holidayAmount": 0,
        "amount": 24486,
        "paid": 22000,
        "status": "已签署未服务",
        "createdAt": "2026-08-15 16:40",
        "period": "2026-09-20 ~ 2026-11-01（42天）",
        "contractNo": "HT20260815009",
        "receiptNo": "SK20260913008",
        "settleNo": "JS20260815001",
        "addrSame": "是",
        "address": "广东省深圳市福田区益田路 5020 号 2603",
        "dueDate": "2026-08-14",
        "twinType": "单胎",
        "twinOrder": "二胎",
        "twinA": "",
        "twinB": "",
        "babyName": "",
        "babyBirth": "",
        "babyGender": "",
        "startDate": "2026-09-20",
        "caregiver": "李淑华",
        "caregiverIdNo": "440103199001174423",
        "suppContent": "上户前交合作押金 500 元，下户即退；提前一天到岗适应环境。",
        "payments": [
          {
            "amount": 22000,
            "time": "2026-08-15 16:40",
            "type": "定金",
            "method": "动态支付码",
            "payNo": "SK20260913008"
          }
        ],
        "refunds": [],
        "contracts": [
          {
            "code": "HT20260815009",
            "tpl": "月嫂服务三方合同",
            "status": "完成",
            "signedAt": "2026-08-15 16:40"
          }
        ],
        "schedule": {
          "staffId": 4,
          "depositStatus": "已交",
          "staffName": "李淑华",
          "status": "booked",
          "period": "2026-09-20 ~ 2026-11-01",
          "bookTime": "2026-08-15 16:40"
        },
        "stayHome": "是",
        "servicePeriod": "住家",
        "servicePlace": "居家",
        "remark": "已签待上户，客户希望提前一天到家熟悉环境。",
        "customerId": 4,
        "discount": 100,
        "changes": [],
        "cancelReason": "",
        "cancelledBy": "",
        "cancelledAt": ""
      },
      {
        "id": 5,
        "orderNo": "DD20260810004",
        "customer": "刘七",
        "customerPhone": "135****7777",
        "entity": "上海XX照护有限公司",
        "biz": "养老",
        "pkg": "养老护工服务 · 标准级",
        "days": 30,
        "pkgAmount": 9810,
        "holidayAmount": 0,
        "amount": 9810,
        "paid": 9810,
        "status": "服务中",
        "createdAt": "2026-08-10 11:00",
        "period": "2026-08-15 ~ 2026-09-14（30天）",
        "contractNo": "HT20260810004",
        "receiptNo": "SK20260810004",
        "settleNo": "JS20260810001",
        "addrSame": "是",
        "address": "上海市杨浦区四平路 1200 号 601",
        "dueDate": "",
        "twinType": "",
        "twinOrder": "",
        "twinA": "",
        "twinB": "",
        "babyName": "",
        "babyBirth": "",
        "babyGender": "",
        "startDate": "2026-08-11",
        "caregiver": "赵玉兰",
        "caregiverIdNo": "310104197505064429",
        "suppContent": "老人有轻度高血压，需按医嘱提醒服药。",
        "payments": [
          {
            "amount": 9810,
            "time": "2026-08-10 11:00",
            "type": "合同金",
            "method": "动态支付码",
            "payNo": "SK20260810004"
          }
        ],
        "refunds": [],
        "contracts": [
          {
            "code": "HT20260810004",
            "tpl": "养老服务三方合同",
            "status": "完成",
            "signedAt": "2026-08-10 11:00"
          }
        ],
        "schedule": {
          "staffId": 5,
          "staffName": "赵玉兰",
          "status": "serving",
          "period": "2026-08-15 ~ 2026-09-14",
          "bookTime": "2026-08-10 11:00"
        },
        "stayHome": "是",
        "servicePeriod": "住家",
        "servicePlace": "居家",
        "remark": "老人半失能、需夜间翻身与如厕协助，家属白班在家。",
        "elderlyName": "刘老先生",
        "elderlyGender": "男",
        "elderlyAge": "78",
        "healthStatus": "半失能",
        "nursingNeeds": [
          "翻身拍背",
          "血糖血压监测"
        ],
        "chronicDisease": [
          "高血压"
        ],
        "familySupport": "与配偶同住，夜间需护理员陪护",
        "customerId": 5,
        "discount": 100,
        "changes": [],
        "cancelReason": "",
        "cancelledBy": "",
        "cancelledAt": ""
      },
      {
        "id": 6,
        "orderNo": "DD20260805002",
        "customer": "赵八",
        "customerPhone": "133****6666",
        "entity": "上海XX家政有限公司",
        "biz": "月嫂",
        "pkg": "月嫂服务 · S5级别",
        "days": 42,
        "pkgAmount": 22386,
        "holidayAmount": 0,
        "amount": 22386,
        "paid": 20300,
        "status": "服务完成",
        "createdAt": "2026-08-05 15:30",
        "period": "2026-08-06 ~ 2026-09-16（42天）",
        "contractNo": "HT20260805002",
        "receiptNo": "SK20260910005",
        "settleNo": "JS20260910002",
        "addrSame": "否",
        "address": "上海市虹口区四川北路 1000 号 5 号楼 702 室",
        "dueDate": "2026-08-01",
        "twinType": "单胎",
        "twinOrder": "一胎",
        "twinA": "",
        "twinB": "",
        "babyName": "赵小宝",
        "babyBirth": "2026-08-03",
        "babyGender": "男",
        "startDate": "2026-08-05",
        "caregiver": "刘桂芳",
        "caregiverIdNo": "340102198003152246",
        "suppContent": "月子餐一日五餐，含两次加餐；不做全家正餐之外的额外加工。",
        "payments": [
          {
            "amount": 300,
            "time": "2026-07-28 10:00",
            "type": "诚意金",
            "method": "动态支付码",
            "payNo": "SK20260728001"
          },
          {
            "amount": 20000,
            "time": "2026-08-05 15:30",
            "type": "定金",
            "method": "动态支付码",
            "payNo": "SK20260805001"
          }
        ],
        "refunds": [
          {
            "amount": 2000,
            "time": "2026-09-10 14:00",
            "reason": "客户临时有事，部分退款",
            "status": "退款成功",
            "payNo": "SK20260805001"
          }
        ],
        "contracts": [
          {
            "code": "HT20260805002",
            "tpl": "月嫂服务三方合同",
            "status": "完成",
            "signedAt": "2026-08-05 15:30"
          }
        ],
        "schedule": {
          "staffId": 1,
          "staffName": "刘桂芳",
          "status": "completed",
          "period": "2026-08-06 ~ 2026-09-16",
          "bookTime": "2026-08-05 15:30",
          "endDate": "2026-09-16"
        },
        "stayHome": "是",
        "servicePeriod": "住家",
        "servicePlace": "居家",
        "remark": "客户在意乳房护理与催乳，指定要熟练手。",
        "customerId": 6,
        "discount": 100,
        "changes": [],
        "cancelReason": "",
        "cancelledBy": "",
        "cancelledAt": ""
      },
      {
        "id": 7,
        "orderNo": "DD20260912007",
        "customer": "周九",
        "customerPhone": "132****5555",
        "entity": "深圳ZZ家政服务有限公司",
        "biz": "育婴师",
        "pkg": "育婴师服务 · 高级",
        "days": 30,
        "pkgAmount": 14400,
        "holidayAmount": 0,
        "amount": 14400,
        "paid": 4320,
        "status": "意向订单",
        "createdAt": "2026-09-12 10:00",
        "period": "2026-10-01 ~ 2026-10-30（30天）",
        "contractNo": "HT20260912007",
        "receiptNo": "SK20260913033",
        "settleNo": "待生成",
        "addrSame": "是",
        "address": "广东省广州市海珠区新港东路 1000 号 1704",
        "dueDate": "",
        "twinType": "单胎",
        "twinOrder": "一胎",
        "twinA": "",
        "twinB": "",
        "babyName": "周朵朵",
        "babyBirth": "2026-06-02",
        "babyGender": "女",
        "startDate": "",
        "caregiver": "李淑华",
        "caregiverIdNo": "440103199001174423",
        "suppContent": "需完成作息表与辅食记录，每周向家长反馈一次。",
        "payments": [
          {
            "amount": 4320,
            "time": "2026-09-13 15:10",
            "type": "定金",
            "method": "动态支付码",
            "payNo": "SK20260913033"
          }
        ],
        "refunds": [],
        "contracts": [
          {
            "code": "HT20260912007",
            "tpl": "育婴师服务三方合同",
            "status": "草稿",
            "signedAt": ""
          }
        ],
        "schedule": null,
        "stayHome": "否",
        "servicePeriod": "白班",
        "servicePlace": "居家",
        "remark": "宝宝六个多月，主要需求是作息调整与辅食添加。",
        "nightSleep": "否",
        "careFocus": [
          "喂养护理",
          "辅食制作",
          "早教引导"
        ],
        "specialNeeds": [
          "早产儿"
        ],
        "customerId": 7,
        "discount": 100,
        "changes": [],
        "cancelReason": "",
        "cancelledBy": "",
        "cancelledAt": ""
      },
      {
        "id": 8,
        "orderNo": "DD20260914002",
        "customer": "吴十",
        "customerPhone": "131****4444",
        "entity": "广州YY家政服务有限公司",
        "biz": "月嫂",
        "pkg": "月嫂服务 · Y4级别",
        "days": 26,
        "pkgAmount": 15600,
        "holidayAmount": 0,
        "amount": 15600,
        "paid": 4680,
        "status": "意向订单",
        "createdAt": "2026-09-14 14:30",
        "period": "2026-10-05 ~ 2026-10-30（26天）",
        "contractNo": "HT20260915002",
        "receiptNo": "SK20260915032",
        "settleNo": "待生成",
        "addrSame": "是",
        "address": "广东省广州市白云区机场路 60 号 3 栋 502",
        "dueDate": "2026-09-20",
        "twinType": "双胎",
        "twinOrder": "一胎",
        "twinA": "S5",
        "twinB": "Y4",
        "babyName": "",
        "babyBirth": "",
        "babyGender": "",
        "startDate": "",
        "caregiver": "",
        "caregiverIdNo": "",
        "suppContent": "双胎按 A+B 套餐合并计价，月嫂需协助准备产妇一日三餐，家属餐食不含在内。",
        "payments": [
          {
            "amount": 4680,
            "time": "2026-09-15 09:40",
            "type": "定金",
            "method": "动态支付码",
            "payNo": "SK20260915032"
          }
        ],
        "refunds": [],
        "contracts": [
          {
            "code": "HT20260915002",
            "tpl": "月嫂服务三方合同",
            "status": "拒签",
            "signedAt": ""
          }
        ],
        "schedule": null,
        "stayHome": "是",
        "servicePeriod": "住家",
        "servicePlace": "居家",
        "remark": "双胎意向单，客户在等家里人看完简历再定。",
        "customerId": 8,
        "discount": 100,
        "changes": [],
        "cancelReason": "",
        "cancelledBy": "",
        "cancelledAt": ""
      },
      {
        "id": 9,
        "orderNo": "DD20260916001",
        "customer": "郑一",
        "customerPhone": "130****3333",
        "entity": "上海XX家政有限公司",
        "biz": "育婴师",
        "pkg": "育婴师服务 · 高级",
        "days": 30,
        "pkgAmount": 14400,
        "holidayAmount": 0,
        "amount": 14400,
        "paid": 4320,
        "status": "意向订单",
        "createdAt": "2026-09-16 09:00",
        "period": "2026-10-10 ~ 2026-11-08（30天）",
        "contractNo": "HT20260916001",
        "receiptNo": "SK20260917031",
        "settleNo": "待生成",
        "addrSame": "否",
        "address": "上海市徐汇区宜山路 900 号 5 栋 1102",
        "dueDate": "",
        "twinType": "",
        "twinOrder": "",
        "twinA": "",
        "twinB": "",
        "babyName": "何小满",
        "babyBirth": "2026-03-18",
        "babyGender": "男",
        "startDate": "",
        "caregiver": "",
        "caregiverIdNo": "",
        "suppContent": "",
        "payments": [
          {
            "amount": 4320,
            "time": "2026-09-17 10:20",
            "type": "定金",
            "method": "动态支付码",
            "payNo": "SK20260917031"
          }
        ],
        "refunds": [],
        "contracts": [
          {
            "code": "HT20260916001",
            "tpl": "育婴师服务三方合同",
            "status": "过期",
            "signedAt": ""
          }
        ],
        "schedule": null,
        "stayHome": "否",
        "servicePeriod": "白班",
        "servicePlace": "居家",
        "remark": "客户对比中，要求上门试工一天再签合同。",
        "nightSleep": "否",
        "careFocus": [
          "喂养护理",
          "睡眠规律"
        ],
        "specialNeeds": "辅食初添加、轻度湿疹",
        "customerId": 9,
        "discount": 100,
        "changes": [],
        "cancelReason": "",
        "cancelledBy": "",
        "cancelledAt": ""
      },
      {
        "id": 10,
        "orderNo": "DD20260818006",
        "customer": "孙二",
        "customerPhone": "138****2222",
        "entity": "上海XX照护有限公司",
        "biz": "养老",
        "pkg": "养老护工服务 · 标准级",
        "days": 30,
        "pkgAmount": 9810,
        "holidayAmount": 0,
        "amount": 9810,
        "paid": 9810,
        "status": "已签署未服务",
        "createdAt": "2026-08-18 13:20",
        "period": "2026-09-20 ~ 2026-10-20（30天）",
        "contractNo": "HT20260818006",
        "receiptNo": "SK20260818006",
        "settleNo": "JS20260818001",
        "addrSame": "否",
        "address": "广东省广州市越秀区中山二路 35 号 803",
        "dueDate": "",
        "twinType": "",
        "twinOrder": "",
        "twinA": "",
        "twinB": "",
        "babyName": "",
        "babyBirth": "",
        "babyGender": "",
        "startDate": "2026-09-20",
        "caregiver": "赵玉兰",
        "caregiverIdNo": "310104197505064429",
        "suppContent": "陪护期间不得外出住宿；家属轮流在家，护工负责夜间看护。",
        "payments": [
          {
            "amount": 9810,
            "time": "2026-08-18 13:20",
            "type": "合同金",
            "method": "动态支付码",
            "payNo": "SK20260818006"
          }
        ],
        "refunds": [],
        "contracts": [
          {
            "code": "HT20260818006",
            "tpl": "养老服务三方合同",
            "status": "完成",
            "signedAt": "2026-08-18 13:20"
          }
        ],
        "schedule": {
          "staffId": 5,
          "staffName": "赵玉兰",
          "status": "booked",
          "period": "2026-09-20 ~ 2026-10-20",
          "bookTime": "2026-08-18 13:20"
        },
        "stayHome": "是",
        "servicePeriod": "住家",
        "servicePlace": "居家",
        "remark": "已签未服务，家属要求护工不抽烟、会做软烂餐。",
        "elderlyName": "孙老先生",
        "elderlyGender": "男",
        "elderlyAge": "82",
        "healthStatus": "失能",
        "nursingNeeds": [
          "鼻饲",
          "翻身拍背"
        ],
        "chronicDisease": [
          "糖尿病"
        ],
        "familySupport": "子女周末探视",
        "customerId": 10,
        "discount": 100,
        "changes": [],
        "cancelReason": "",
        "cancelledBy": "",
        "cancelledAt": ""
      },
      {
        "id": 11,
        "orderNo": "DD20260925001",
        "customer": "李四",
        "customerPhone": "139****1234",
        "entity": "广州YY家政服务有限公司",
        "biz": "月嫂",
        "pkg": "月嫂服务 · Y4级别",
        "days": 26,
        "pkgAmount": 15600,
        "holidayAmount": 0,
        "amount": 15600,
        "paid": 0,
        "status": "意向订单",
        "createdAt": "2026-09-25 11:00",
        "period": "2026-11-02 ~ 2026-11-27（26天）",
        "contractNo": "待生成",
        "receiptNo": "待收款",
        "settleNo": "待生成",
        "addrSame": "是",
        "address": "广东省广州市天河区体育西路 191 号 1502",
        "dueDate": "2026-10-25",
        "twinType": "单胎",
        "twinOrder": "二胎",
        "twinA": "",
        "twinB": "",
        "babyName": "",
        "babyBirth": "",
        "babyGender": "",
        "startDate": "",
        "caregiver": "",
        "caregiverIdNo": "",
        "suppContent": "",
        "payments": [],
        "refunds": [],
        "contracts": [],
        "schedule": null,
        "stayHome": "是",
        "servicePeriod": "住家",
        "servicePlace": "居家",
        "remark": "预产期 10-25，先锁档期，合同等出月子中心床位再签。",
        "customerId": 2,
        "discount": 100,
        "changes": [
          {
            "type": "服务信息变更",
            "time": "2026-09-26 15:05",
            "operator": "客服-赵敏",
            "reason": "客户改约上户日期",
            "rows": [
              {
                "label": "上户日期",
                "before": "2026-10-26",
                "after": "2026-11-02"
              }
            ]
          }
        ],
        "cancelReason": "",
        "cancelledBy": "",
        "cancelledAt": ""
      },
      {
        "id": 12,
        "orderNo": "DD20260908003",
        "customer": "陈五",
        "customerPhone": "134****8899",
        "entity": "广州YY家政服务有限公司",
        "biz": "月嫂",
        "pkg": "月嫂服务 · Y4级别",
        "days": 28,
        "pkgAmount": 16800,
        "holidayAmount": 0,
        "amount": 16800,
        "paid": 5040,
        "status": "意向订单",
        "createdAt": "2026-09-08 10:00",
        "period": "2026-09-21 ~ 2026-10-18（28天）",
        "contractNo": "HT20260908004",
        "receiptNo": "SK20260908034",
        "settleNo": "待生成",
        "addrSame": "是",
        "address": "广东省佛山市南海区桂澜中路 18 号 1203",
        "dueDate": "2026-09-18",
        "twinType": "单胎",
        "twinOrder": "一胎",
        "twinA": "",
        "twinB": "",
        "babyName": "",
        "babyBirth": "",
        "babyGender": "",
        "startDate": "",
        "caregiver": "王春梅",
        "caregiverIdNo": "320102198505123347",
        "suppContent": "",
        "payments": [
          {
            "amount": 5040,
            "time": "2026-09-08 11:20",
            "type": "定金",
            "method": "动态支付码",
            "payNo": "SK20260908034"
          }
        ],
        "refunds": [],
        "contracts": [
          {
            "code": "HT20260908004",
            "tpl": "月嫂服务三方合同",
            "status": "签署中",
            "signedAt": ""
          }
        ],
        "schedule": null,
        "stayHome": "是",
        "servicePeriod": "住家",
        "servicePlace": "居家",
        "remark": "客户要 28 天档期，超出标准 26 天部分按日结。",
        "customerId": 11,
        "discount": 100,
        "changes": [
          {
            "type": "金额变更",
            "time": "2026-09-09 11:20",
            "operator": "销售-陈昊",
            "reason": "意向订单阶段调整产品与金额",
            "rows": [
              {
                "label": "服务天数",
                "before": "26天",
                "after": "28天"
              },
              {
                "label": "套餐金额",
                "before": "¥15600",
                "after": "¥16800"
              }
            ]
          }
        ],
        "cancelReason": "",
        "cancelledBy": "",
        "cancelledAt": ""
      }
    ];

  // ==================== 工具 ====================
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const getCustomerByName = (name) => CUSTOMERS.find(c => c.name === name) || null;
  const homeAddrOf = (customerName) => (getCustomerByName(customerName) || {}).homeAddr || '';

  // order-manage：订单列表（即 ORDERS 深拷贝，字段已含孕产带出）
  const orders = () => clone(ORDERS);
  // contract-manage：把订单映射成合同页的订单视图（含客户甲方栏、锁档、定金、业务字段）
  const contractOrders = () => ORDERS.map(o => {
    const c = getCustomerByName(o.customer) || {};
    const deposit = (o.payments || []).filter(p => p.type === '定金');
    const pkgLevel = (() => {
      const m = String(o.pkg || '').match(/·\s*(.+)$/);
      return m ? m[1].replace('级别', '') : '';
    })();
    const scheds = (Array.isArray(o.schedules) && o.schedules.length) ? o.schedules : (o.schedule ? [o.schedule] : []);
    const locks = scheds.filter(s => ['locked', 'booked', 'serving'].includes(s.status)).map(s => ({
      staffId: s.staffId, staffName: s.staffName, period: s.period, days: s.days || o.days,
      status: s.status === 'serving' ? 'booked' : s.status
    }));
    const active = scheds.find(s => s.status === 'serving') || scheds.find(s => s.status === 'booked') || scheds.find(s => s.status === 'locked') || null;
    // 在岗护理人员以档期段为准（换人只改段），无段时（意向阶段先派人）回落到订单上的快照
    const onDuty = active || scheds.find(s => s.isActive) || [...scheds].reverse().find(s => s.staffName) || null;
    const caregiverName = (onDuty && onDuty.staffName) || o.caregiver || '';
    const caregiverFile = caregiverName ? (staffByName(caregiverName) || null) : null;
    const discount = o.discount || 100;
    return {
      id: o.id, orderNo: o.orderNo, customerId: o.customerId, customer: o.customer, customerPhone: o.customerPhone,
      idType: c.idType || '身份证', idNumber: c.idNumber || '', idUntil: c.idUntil || '', homeAddr: c.homeAddr || '',
      address: o.address || c.homeAddr || '', addrSame: o.addrSame || '是',
      entity: o.entity, biz: o.biz, pkg: o.pkg,
      serviceDays: o.days, pkgAmount: o.pkgAmount, discount, discountedAmount: Math.round((o.pkgAmount || 0) * discount / 100),
      holidayAmount: o.holidayAmount, amount: o.amount, paid: receivedOfOrder(o), refunded: refundedOfOrder(o), pending: pendingOfOrder(o),
      partyRel: c.partyRel || '', emergName: c.emergName || '', emergRel: c.emergRel || '', emergPhone: c.emergPhone || '',
      caregiverName, caregiverIdNo: (caregiverFile && caregiverFile.idNumber) || o.caregiverIdNo || '',
      dueDate: o.dueDate || '', twinType: o.twinType || '', twinOrder: o.twinOrder || '', twinA: o.twinA || '', twinB: o.twinB || '',
      stayHome: o.stayHome || '', servicePeriod: o.servicePeriod || '', servicePlace: o.servicePlace || '',
      period: o.period || '', startDate: o.startDate || '', firstServiceTime: o.firstServiceTime || '', lastOffTime: o.lastOffTime || '', suppContent: o.suppContent || '',
      babyName: o.babyName || '', babyBirth: o.babyBirth || '', babyGender: o.babyGender || '',
      nightSleep: o.nightSleep || '', careFocus: o.careFocus || [], specialNeeds: o.specialNeeds || [],
      elderlyName: o.elderlyName || '', elderlyGender: o.elderlyGender || '', elderlyAge: o.elderlyAge || '',
      healthStatus: o.healthStatus || '', nursingNeeds: o.nursingNeeds || [], chronicDisease: o.chronicDisease || [], familySupport: o.familySupport || '',
      pkgLevel: pkgLevel, depositNo: deposit.length ? deposit[0].payNo : '', depositAmount: deposit.reduce((s, p) => s + (p.amount || 0), 0),
      orderStatus: o.status, firstSignAt: o.firstSignAt || '', remark: o.remark || '',
      contracts: clone(o.contracts || []), payments: clone(o.payments || []), refunds: clone(o.refunds || []),
      locks
    };
  });
  // order-manage：创建订单下拉用的客户简表
  const customerListForOrder = () => CUSTOMERS.map(c => ({ id: c.id, name: c.name, phone: c.phone, dept: c.dept, homeAddr: c.homeAddr }));
  // 全量客户档案
  const customers = () => clone(CUSTOMERS);

  // 订单金额三件套：全站唯一口径
  // 待收款 = 应收 −（已收 − 已退）；已取消订单不再有待收
  const receivedOfOrder = (o) => (o && o.payments || []).reduce((s, p) => s + (p.amount || 0), 0);
  const refundedOfOrder = (o) => (o && o.refunds || []).filter(r => r.status === '退款成功').reduce((s, r) => s + (r.amount || 0), 0);
  const pendingOfOrder = (o) => {
    if (!o || o.status === '已取消') return 0;
    return Math.max(0, (o.amount || 0) - (receivedOfOrder(o) - refundedOfOrder(o)));
  };
  // 客户按 ID / 编号 / 姓名回查（跨页深链与订单反查用）
  const customerByKey = (key) => CUSTOMERS.find(c => c.id === key || c.code === key || c.name === key) || null;

  // customer-manage：客户 + 其名下订单（收款流水/退款/合同由订单派生，不再各自硬编码）
  const leadOfCustomer = (c) => (LEADS || []).find(l => (c.leadId && l.id === c.leadId) || (c.leadNo && l.leadNo === c.leadNo) || (l.status === '已转客户' && l.convertedCustomer === c.name)) || {};
  const customerManageTable = () => CUSTOMERS.map(c => {
    const os = ORDERS.filter(o => o.customer === c.name);
    const ordersView = os.map(o => {
      const refunded = refundedOfOrder(o);
      const staffRead = !!o.caregiver && (o.status === '服务完成' || o.status === '服务中');
      return {
        orderNo: o.orderNo, pkg: o.pkg, days: o.days, biz: o.biz, entity: o.entity,
        amount: o.amount, paid: receivedOfOrder(o), refunded: refunded, pending: pendingOfOrder(o), status: o.status, createdAt: o.createdAt,
        contracts: (o.contracts || []).map(ct => ({
          code: ct.code, status: ct.status, signedAt: ct.signedAt,
          signers: { customer: { read: true }, entity: { read: true }, staff: { read: staffRead } }
        })),
      };
    });
    const status = !ordersView.length ? '新建'
      : ordersView.some(o => o.status === '服务中') ? '服务中'
      : ordersView.some(o => o.status === '服务完成' || o.status === '已签署未服务') ? '已成交'
      : ordersView.every(o => o.status === '已取消') ? '已流失'
      : '意向';
    return {
      id: c.id, code: c.code, name: c.name, phone: c.phone, dept: c.dept, consultant: c.consultant,
      orderCount: ordersView.length,
      totalAmount: ordersView.reduce((a, o) => a + (o.amount || 0), 0),
      createdAt: c.createdAt, status: status, stage: c.stage || '信任基础', source: c.source || '',
      sourceLevel1: c.sourceLevel1 || String(c.source || '').split(' / ')[0] || '',
      sourceLevel2: c.sourceLevel2 || String(c.source || '').split(' / ')[1] || '',
      referrer: referrerOfCustomer(c.name) || c.referrer || '',
      leadId: c.leadId || null, leadNo: c.leadNo || '',
      idType: c.idType, idNumber: c.idNumber, idUntil: c.idUntil || '',
      partyRel: c.partyRel, homeAddr: c.homeAddr,
      emergName: c.emergName, emergRel: c.emergRel, emergPhone: c.emergPhone, remark: c.remark || '',
      acquiredAt: c.acquiredAt || leadOfCustomer(c).acquiredAt || '',
      authPhone: c.authPhone || '', openid: c.openid || '', unionid: c.unionid || '',
      wechat: c.wechat || '', follows: c.follows || [],
      wecomExternalId: c.wecomExternalId || '', wecomBindAt: c.wecomBindAt || '',
      orders: ordersView
    };
  });

  // ==================== 护理人员档案（人级公共 + 岗位骨架 + 岗位专属扩展 · 唯一源） ====================
  // 字段口径见《护理人员-字段.md》；跨页只读派生，页面内改动为会话级 demo。
      const STAFF_SEED = [
        {
          "id": 1,
          "name": "刘桂芳",
          "gender": "女",
          "birthDate": "1982-04-18",
          "zodiac": "狗",
          "constellation": "白羊座",
          "nativePlace": "湖南邵阳",
          "ethnicity": "汉族",
          "education": "初中",
          "marital": "已婚",
          "fertility": "已育",
          "childrenCount": 2,
          "phone": "139****1234",
          "idType": "身份证",
          "idNumber": "340102198003152246",
          "idUntil": "2028-05-20",
          "idFront": "已上传（2020-03-12）",
          "idBack": "已上传（2020-03-12）",
          "address": "上海市浦东新区张杨路 800 弄 15 号 902",
          "avatar": "",
          "jobs": [
            "月嫂"
          ],
          "employment": "劳务合作",
          "employmentSub": "签约制",
          "depositStatus": "已交",
          "status": "在册",
          "statusChangedAt": "2020-03-12",
          "archiveCreatedAt": "2020-03-12",
          "area": "上海 · 浦东/徐汇",
          "employmentNote": "按单结算；长单优先，夜班需提前沟通",
          "bio": "湖南邵阳人，做月嫂 6 年、家政 8 年。之前在县医院儿科当护士，护理功底扎实，擅长早产儿与双胞胎护理、月子餐制作和产后恢复指导，习惯用护理日志记录宝宝每天的喂养与睡眠。普通话和粤语都能沟通，可住家 24 小时服务。",
          "bioTags": [
            "擅长双胎",
            "催乳口碑好",
            "客户零投诉"
          ],
          "emergencyContact": "张建国",
          "emergencyPhone": "138****1111",
          "emergencyRelation": "配偶",
          "smoke": false,
          "petFear": "可接受圈养宠物",
          "driving": "有驾照，经验少",
          "languages": [
            "普通话"
          ],
          "cuisines": [
            "粤菜",
            "煲汤炖品",
            "药膳调理"
          ],
          "exams": [
            {
              "name": "乙肝",
              "until": "2027-04-15"
            },
            {
              "name": "艾滋",
              "until": "2027-04-15"
            },
            {
              "name": "梅毒",
              "until": "2026-11-30"
            },
            {
              "name": "白带",
              "until": "2026-10-29"
            },
            {
              "name": "胸透",
              "until": "2027-03-01"
            }
          ],
          "examPhotos": [
            "体检报告 2026-04"
          ],
          "certs": [
            {
              "name": "母婴护理师证",
              "photos": [
                "证书照片 1",
                "证书照片 2"
              ]
            },
            {
              "name": "催乳师证",
              "photos": [
                "证书照片 1"
              ]
            },
            {
              "name": "产康师证",
              "photos": []
            }
          ],
          "bankName": "招商银行",
          "bankCard": "**** 6688",
          "walletOpened": true,
          "payeeName": "刘桂芳",
          "salaryByProxy": false,
          "payeeIdNumber": "",
          "payeePhone": "",
          "payeeIdFront": "已上传（2020-03-12）",
          "payeeIdBack": "已上传（2020-03-12）",
          "delegateFile": "",
          "hireDate": "2020-03-12",
          "hireChannel": "老客户推荐",
          "referrerName": "张阿姨",
          "lifePhotos": [
            "生活照 1",
            "生活照 2"
          ],
          "workHistory": [
            {
              "period": "2012 ~ 2018",
              "company": "老家县人民医院 · 儿科",
              "role": "护士",
              "note": "入行前职业（护理功底来源）"
            },
            {
              "period": "2018-03 ~ 2020-02",
              "company": "多喜娃",
              "role": "育婴师",
              "note": "入行起点：育婴 / 早教"
            },
            {
              "period": "2020-03 ~ 至今",
              "company": "氧阁",
              "role": "月嫂（Y7）",
              "note": "2020-03-12 入职，直招"
            }
          ],
          "profiles": {
            "月嫂": {
              "proficiency": "熟手",
              "serviceLevel": "Y7",
              "workYears": "8年",
              "serviceDays": 1580,
              "managerTeacher": "周芸",
              "trainerTeacher": "李桂枝",
              "skills": [
                "产康技能",
                "母婴护理",
                "宝宝常见疾病和预防",
                "乳房护理",
                "做饭好吃",
                "早产",
                "双胎",
                "巨大儿护理",
                "按摩",
                "催乳"
              ],
              "orderTypes": [
                "可接长单(52天以上)",
                "可接月子中心一对一"
              ],
              "photos": [
                "服务照片 1",
                "服务照片 2",
                "服务照片 3"
              ],
              "video": "已上传（2026-07-02）",
              "resume": "8年月嫂经验，服务过50+家庭，擅长新生儿护理、月子餐制作、产后恢复指导。",
              "reviews": [
                {
                  "customer": "谢女士",
                  "date": "2022.03.28",
                  "text": "阿姨人挺好的，做事麻利、有责任感。月子餐每天变着花样，宝宝也带得安稳。",
                  "photos": [
                    "好评照片 1",
                    "好评照片 2"
                  ]
                },
                {
                  "customer": "李女士",
                  "date": "2023.06.12",
                  "text": "上户 26 天，宝宝夜里醒得少，阿姨记录得很细，出月子还教了我们抚触和洗澡。",
                  "photos": [
                    "好评照片 1"
                  ]
                }
              ],
              "employment": "劳务合作",
              "referrerName": "张阿姨"
            }
          },
          "code": "ACC-00001",
          "stopReason": "",
          "stopUntil": "",
          "examOrg": "上海市第一妇婴保健院",
          "examReportNo": "TJ2026-0418"
        },
        {
          "id": 2,
          "name": "陈秀英",
          "gender": "女",
          "birthDate": "1987-07-22",
          "zodiac": "兔",
          "constellation": "巨蟹座",
          "nativePlace": "广东梅州",
          "ethnicity": "汉族",
          "education": "高中",
          "marital": "已婚",
          "fertility": "已育",
          "childrenCount": 1,
          "phone": "138****5678",
          "idType": "身份证",
          "idNumber": "440104198707223364",
          "idUntil": "2029-08-14",
          "idFront": "已上传（2021-01-08）",
          "idBack": "已上传（2021-01-08）",
          "address": "上海市静安区共和新路 366 号 802",
          "avatar": "",
          "jobs": [
            "月嫂",
            "育婴师"
          ],
          "employment": "员工制",
          "employmentSub": "",
          "depositStatus": "",
          "status": "在册",
          "statusChangedAt": "2021-01-08",
          "archiveCreatedAt": "2021-01-08",
          "area": "上海 · 静安",
          "employmentNote": "员工制，五险由公司缴纳；可月嫂 / 育婴师互转",
          "bio": "广东梅州人，先做育婴师后转月嫂，两条线都带过。擅长早产儿与双胞胎护理，也做 0-3 岁的早教和辅食。做事讲规矩，上户先跟宝妈对齐作息和喂养方式，再按护理日志逐日记录。",
          "bioTags": [
            "月嫂育婴双岗",
            "早教引导细",
            "回头客多"
          ],
          "emergencyContact": "李强",
          "emergencyPhone": "137****2222",
          "emergencyRelation": "配偶",
          "smoke": false,
          "petFear": "怕狗",
          "driving": "有驾照，没开过",
          "languages": [
            "普通话",
            "粤语"
          ],
          "cuisines": [
            "江浙菜",
            "面食点心"
          ],
          "exams": [
            {
              "name": "乙肝",
              "until": "2027-05-20"
            },
            {
              "name": "艾滋",
              "until": "2027-05-20"
            },
            {
              "name": "梅毒",
              "until": "2026-12-10"
            },
            {
              "name": "白带",
              "until": "2026-10-25"
            },
            {
              "name": "胸透",
              "until": "2027-02-28"
            }
          ],
          "examPhotos": [
            "体检报告 2026-05",
            "补检：白带 2026-06"
          ],
          "certs": [
            {
              "name": "母婴护理师证",
              "photos": [
                "证书照片 1"
              ]
            },
            {
              "name": "产康师证",
              "photos": []
            },
            {
              "name": "育婴员证",
              "photos": [
                "证书照片 1",
                "证书照片 2"
              ]
            }
          ],
          "bankName": "招商银行",
          "bankCard": "**** 5678",
          "walletOpened": true,
          "payeeName": "陈秀英",
          "salaryByProxy": false,
          "payeeIdNumber": "",
          "payeePhone": "",
          "payeeIdFront": "已上传（2021-01-08）",
          "payeeIdBack": "已上传（2021-01-08）",
          "delegateFile": "",
          "hireDate": "2021-01-08",
          "hireChannel": "人力公司",
          "referrerName": "优仕人力",
          "lifePhotos": [
            "生活照 1"
          ],
          "workHistory": [
            {
              "period": "2016 ~ 2018",
              "company": "梅州某幼儿园",
              "role": "保育员",
              "note": "带娃与早教基础"
            },
            {
              "period": "2018-05 ~ 2021-01",
              "company": "广州某家政",
              "role": "育婴师 / 月嫂",
              "note": "两条线都带过"
            },
            {
              "period": "2021-01 ~ 至今",
              "company": "氧阁",
              "role": "月嫂（Y5）/ 育婴师",
              "note": "2021-01-08 入职"
            }
          ],
          "profiles": {
            "月嫂": {
              "proficiency": "熟手",
              "serviceLevel": "Y5",
              "workYears": "6年",
              "serviceDays": 1240,
              "managerTeacher": "周芸",
              "trainerTeacher": "刘姐",
              "skills": [
                "产康技能",
                "母婴护理",
                "宝宝常见疾病和预防",
                "做饭好吃",
                "早产",
                "双胎"
              ],
              "orderTypes": [
                "可接双胎"
              ],
              "photos": [
                "服务照片 1",
                "服务照片 2"
              ],
              "video": "",
              "resume": "6年月嫂经验，擅长早产儿护理、双胞胎护理。",
              "reviews": [
                {
                  "customer": "王先生",
                  "date": "2022.02.02",
                  "text": "早产宝宝照顾得很有耐心，喂养记录清楚，家属很放心。",
                  "photos": []
                }
              ],
              "employment": "员工制",
              "referrerName": "优仕人力"
            },
            "育婴师": {
              "proficiency": "熟手",
              "serviceLevel": "",
              "workYears": "4年",
              "serviceDays": 860,
              "managerTeacher": "周芸",
              "trainerTeacher": "刘姐",
              "skills": [
                "育婴",
                "母婴护理",
                "宝宝常见疾病和预防"
              ],
              "orderTypes": [
                "可接 1-3 岁",
                "可接双胞胎"
              ],
              "photos": [],
              "video": "",
              "resume": "4年育婴师经验，擅长0-3岁婴幼儿早教、辅食制作。",
              "reviews": [
                {
                  "customer": "李女士",
                  "date": "2021.12.16",
                  "text": "陈阿姨育儿经验丰富，每天给孩子按摩和早教，厨艺也好，全家都很感谢她。",
                  "photos": [
                    "好评照片 1"
                  ]
                }
              ],
              "employment": "员工制",
              "referrerName": "优仕人力"
            }
          },
          "code": "ACC-00002",
          "stopReason": "",
          "stopUntil": "",
          "examOrg": "",
          "examReportNo": ""
        },
        {
          "id": 3,
          "name": "王春梅",
          "gender": "女",
          "birthDate": "1985-05-12",
          "zodiac": "牛",
          "constellation": "金牛座",
          "nativePlace": "四川南充",
          "ethnicity": "汉族",
          "education": "初中",
          "marital": "已婚",
          "fertility": "已育",
          "childrenCount": 2,
          "phone": "137****9012",
          "idType": "身份证",
          "idNumber": "320102198505123347",
          "idUntil": "2027-11-02",
          "idFront": "已上传（2022-03-02）",
          "idBack": "已上传（2022-03-02）",
          "address": "广州市天河区体育西路 191 号 1502",
          "avatar": "",
          "jobs": [
            "月嫂"
          ],
          "employment": "劳务合作",
          "employmentSub": "合作制",
          "depositStatus": "",
          "status": "在册",
          "statusChangedAt": "2022-03-02",
          "archiveCreatedAt": "2022-03-02",
          "area": "广州 · 天河",
          "employmentNote": "劳务合作；工资代收，打给配偶王军",
          "bio": "四川南充人，做月嫂 5 年，主做新生儿日常护理与常见疾病预防，会做催乳和乳房护理。口味偏川湘，也能按宝妈体质调整。习惯把每天的情况写在护理日志里，家属随时能看。",
          "bioTags": [
            "月子餐拿手",
            "夜间带睡稳"
          ],
          "emergencyContact": "王军",
          "emergencyPhone": "136****3333",
          "emergencyRelation": "兄弟姐妹",
          "smoke": false,
          "petFear": "不怕",
          "driving": "电动自行车",
          "languages": [
            "普通话"
          ],
          "cuisines": [
            "川菜",
            "家常菜"
          ],
          "exams": [
            {
              "name": "乙肝",
              "until": "2026-09-30"
            },
            {
              "name": "艾滋",
              "until": "2026-09-30"
            },
            {
              "name": "梅毒",
              "until": "2027-02-28"
            },
            {
              "name": "白带",
              "until": "2027-04-30"
            },
            {
              "name": "胸透",
              "until": "2026-11-20"
            }
          ],
          "examPhotos": [],
          "certs": [
            {
              "name": "母婴护理师证",
              "photos": [
                "证书照片 1"
              ]
            }
          ],
          "bankName": "建设银行",
          "bankCard": "**** 9012",
          "walletOpened": false,
          "payeeName": "王军",
          "salaryByProxy": true,
          "payeeIdNumber": "320102198204123456",
          "payeePhone": "136****3333",
          "payeeIdFront": "已上传（2022-03）",
          "payeeIdBack": "已上传（2022-03）",
          "delegateFile": "已上传（2022-03）",
          "hireDate": "2022-03-02",
          "hireChannel": "自招",
          "referrerName": "",
          "lifePhotos": [
            "生活照 1"
          ],
          "workHistory": [
            {
              "period": "2017 ~ 2019",
              "company": "南充某家政",
              "role": "月嫂",
              "note": "入行做月嫂"
            },
            {
              "period": "2019-06 ~ 2022-02",
              "company": "成都某月子中心",
              "role": "月嫂",
              "note": "中心带单为主"
            },
            {
              "period": "2022-03 ~ 至今",
              "company": "氧阁",
              "role": "月嫂（Y4）",
              "note": "2022-03-02 入职"
            }
          ],
          "profiles": {
            "月嫂": {
              "proficiency": "熟手",
              "serviceLevel": "Y4",
              "workYears": "5年",
              "serviceDays": 980,
              "managerTeacher": "红姐",
              "trainerTeacher": "张阿姨",
              "skills": [
                "母婴护理",
                "宝宝常见疾病和预防",
                "乳房护理",
                "催乳"
              ],
              "orderTypes": [
                "只接26天单"
              ],
              "photos": [
                "服务照片 1"
              ],
              "video": "",
              "resume": "5年月嫂经验，擅长新生儿常见疾病预防护理。",
              "reviews": [
                {
                  "customer": "赵女士",
                  "date": "2023.09.08",
                  "text": "做事踏实，月子餐能按我们的四川口味调整，宝宝护理也细心。",
                  "photos": [
                    "好评照片 1"
                  ]
                }
              ],
              "employment": "劳务合作",
              "referrerName": ""
            }
          },
          "code": "ACC-00003",
          "stopReason": "",
          "stopUntil": "",
          "examOrg": "",
          "examReportNo": ""
        },
        {
          "id": 4,
          "name": "李淑华",
          "gender": "女",
          "birthDate": "1990-01-17",
          "zodiac": "马",
          "constellation": "摩羯座",
          "nativePlace": "广东深圳",
          "ethnicity": "汉族",
          "education": "大专",
          "marital": "未婚",
          "fertility": "未育",
          "childrenCount": 0,
          "phone": "136****3456",
          "idType": "身份证",
          "idNumber": "440103199001174423",
          "idUntil": "2031-03-18",
          "idFront": "已上传（2021-07-25）",
          "idBack": "已上传（2021-07-25）",
          "address": "深圳市南山区文心五路 8 号 2601",
          "avatar": "",
          "jobs": [
            "育婴师"
          ],
          "employment": "劳务合作",
          "employmentSub": "合作制",
          "depositStatus": "",
          "status": "在册",
          "statusChangedAt": "2021-07-25",
          "archiveCreatedAt": "2021-07-25",
          "area": "深圳 · 南山",
          "employmentNote": "按单结算；只接深圳南山及周边",
          "bio": "广东深圳人，幼教出身，做育婴师 7 年。擅长 0-3 岁的智力开发与行为引导，月龄小的宝宝（含二月宝、病患儿）也带过。会做辅食和家常餐，普通话、粤语、英语都能沟通。",
          "bioTags": [
            "辅食花样多",
            "作息调整快"
          ],
          "emergencyContact": "陈明",
          "emergencyPhone": "135****4444",
          "emergencyRelation": "配偶",
          "smoke": false,
          "petFear": "怕猫",
          "driving": "有驾照，经验少",
          "languages": [
            "普通话",
            "粤语",
            "英语"
          ],
          "cuisines": [
            "家常菜",
            "煲汤炖品",
            "素食/忌口适配"
          ],
          "exams": [
            {
              "name": "乙肝",
              "until": "2027-06-30"
            },
            {
              "name": "艾滋",
              "until": "2027-06-30"
            },
            {
              "name": "梅毒",
              "until": "2027-03-31"
            },
            {
              "name": "白带",
              "until": "2027-01-15"
            },
            {
              "name": "胸透",
              "until": "2027-08-31"
            }
          ],
          "examPhotos": [
            "体检报告 2026-06"
          ],
          "certs": [
            {
              "name": "育婴员证",
              "photos": [
                "证书照片 1",
                "证书照片 2"
              ]
            },
            {
              "name": "早期教育指导师证",
              "photos": [
                "证书照片 1"
              ]
            }
          ],
          "bankName": "招商银行",
          "bankCard": "**** 3456",
          "walletOpened": true,
          "payeeName": "李淑华",
          "salaryByProxy": false,
          "payeeIdNumber": "",
          "payeePhone": "",
          "payeeIdFront": "已上传（2021-07-25）",
          "payeeIdBack": "已上传（2021-07-25）",
          "delegateFile": "",
          "hireDate": "2021-07-25",
          "hireChannel": "渠道公司",
          "referrerName": "某人力公司",
          "lifePhotos": [
            "生活照 1",
            "生活照 2"
          ],
          "workHistory": [
            {
              "period": "2014 ~ 2016",
              "company": "深圳某幼儿园",
              "role": "幼师",
              "note": "学前教育背景"
            },
            {
              "period": "2016-06 ~ 2021-07",
              "company": "深圳某家庭",
              "role": "育婴师",
              "note": "0-3 岁长期带养"
            },
            {
              "period": "2021-07 ~ 至今",
              "company": "氧阁",
              "role": "育婴师",
              "note": "2021-07-25 入职"
            }
          ],
          "profiles": {
            "育婴师": {
              "proficiency": "熟手",
              "serviceLevel": "",
              "workYears": "7年",
              "serviceDays": 1120,
              "managerTeacher": "红姐",
              "trainerTeacher": "刘洋",
              "skills": [
                "育婴",
                "母婴护理",
                "宝宝常见疾病和预防",
                "二月宝护理",
                "病患儿护理",
                "做饭好吃",
                "教师经验"
              ],
              "orderTypes": [
                "可接 0-6 月",
                "可接 6-12 月",
                "可接 1-3 岁"
              ],
              "photos": [
                "服务照片 1",
                "服务照片 2"
              ],
              "video": "已上传（2026-05-18）",
              "resume": "7年育婴师经验，擅长婴幼儿智力开发、行为引导。",
              "reviews": [
                {
                  "customer": "周女士",
                  "date": "2024.03.20",
                  "text": "幼教出身，早教很专业，孩子很喜欢她，中英文儿歌都会。",
                  "photos": []
                }
              ],
              "employment": "劳务合作",
              "referrerName": "某人力公司"
            }
          },
          "code": "ACC-00004",
          "stopReason": "",
          "stopUntil": "",
          "examOrg": "",
          "examReportNo": ""
        },
        {
          "id": 5,
          "name": "赵玉兰",
          "gender": "女",
          "birthDate": "1975-05-06",
          "zodiac": "兔",
          "constellation": "金牛座",
          "nativePlace": "江苏南通",
          "ethnicity": "汉族",
          "education": "高中",
          "marital": "丧偶",
          "fertility": "已育",
          "childrenCount": 2,
          "phone": "135****7890",
          "idType": "身份证",
          "idNumber": "310104197505064429",
          "idUntil": "2026-12-30",
          "idFront": "已上传（2020-06-10）",
          "idBack": "已上传（2020-06-10）",
          "address": "上海市杨浦区四平路 1200 号 601",
          "avatar": "",
          "jobs": [
            "养老护工"
          ],
          "employment": "员工制",
          "employmentSub": "",
          "depositStatus": "",
          "status": "在册",
          "statusChangedAt": "2020-06-10",
          "archiveCreatedAt": "2020-06-10",
          "area": "上海 · 徐汇",
          "employmentNote": "员工制；养老院与居家单都接",
          "bio": "江苏南通人，做养老护理 10 年，护士出身。失能老人照护、康复训练是强项，翻身拍背、鼻饲、血糖血压监测都做过；也懂中医护理和按摩。老人有慢病时会按医嘱盯服药。",
          "bioTags": [
            "护士出身",
            "卧床护理稳",
            "家属沟通好"
          ],
          "emergencyContact": "赵刚",
          "emergencyPhone": "134****5555",
          "emergencyRelation": "子女",
          "smoke": false,
          "petFear": "怕猫",
          "driving": "无驾照",
          "languages": [
            "普通话"
          ],
          "cuisines": [
            "东北菜",
            "面食点心"
          ],
          "exams": [
            {
              "name": "乙肝",
              "until": "2026-12-31"
            },
            {
              "name": "艾滋",
              "until": "2026-12-31"
            },
            {
              "name": "梅毒",
              "until": "2027-05-31"
            },
            {
              "name": "白带",
              "until": "2026-11-05"
            },
            {
              "name": "胸透",
              "until": "2027-04-30"
            }
          ],
          "examPhotos": [
            "体检报告 2026-05"
          ],
          "certs": [
            {
              "name": "养老护理员证",
              "photos": [
                "证书照片 1"
              ]
            },
            {
              "name": "医疗护理员证",
              "photos": []
            },
            {
              "name": "急救员证",
              "photos": [
                "证书照片 1",
                "证书照片 2"
              ]
            }
          ],
          "bankName": "工商银行",
          "bankCard": "**** 7890",
          "walletOpened": false,
          "payeeName": "赵玉兰",
          "salaryByProxy": false,
          "payeeIdNumber": "",
          "payeePhone": "",
          "payeeIdFront": "已上传（2020-06-10）",
          "payeeIdBack": "已上传（2020-06-10）",
          "delegateFile": "",
          "hireDate": "2020-06-10",
          "hireChannel": "人力公司",
          "referrerName": "安康人力",
          "lifePhotos": [
            "生活照 1",
            "生活照 2",
            "生活照 3"
          ],
          "workHistory": [
            {
              "period": "2010 ~ 2015",
              "company": "南通某医院",
              "role": "护工",
              "note": "临床照护经验"
            },
            {
              "period": "2015-04 ~ 2020-05",
              "company": "上海某养老院",
              "role": "护理员",
              "note": "失能老人照护"
            },
            {
              "period": "2020-06 ~ 至今",
              "company": "氧阁",
              "role": "养老护工",
              "note": "2020-06-10 入职"
            }
          ],
          "profiles": {
            "养老护工": {
              "proficiency": "熟手",
              "serviceLevel": "",
              "workYears": "10年",
              "serviceDays": 1460,
              "managerTeacher": "何芳",
              "trainerTeacher": "刘洋",
              "skills": [
                "中医护理",
                "护士经验",
                "按摩",
                "老年康复护理",
                "卧床护理"
              ],
              "orderTypes": [
                "自理",
                "半失能",
                "失能",
                "认知症"
              ],
              "photos": [
                "服务照片 1"
              ],
              "video": "",
              "resume": "10年养老护理经验，擅长失能老人照护、康复训练。",
              "reviews": [
                {
                  "customer": "刘先生",
                  "date": "2023.11.05",
                  "text": "照顾卧床老人很专业，翻身拍背、测血压都很熟练，家属省心。",
                  "photos": [
                    "好评照片 1"
                  ]
                }
              ],
              "employment": "员工制",
              "referrerName": "安康人力"
            }
          },
          "code": "ACC-00005",
          "stopReason": "",
          "stopUntil": "",
          "examOrg": "",
          "examReportNo": ""
        },
        {
          "id": 6,
          "name": "孙丽",
          "gender": "女",
          "birthDate": "1996-11-03",
          "zodiac": "鼠",
          "constellation": "天蝎座",
          "nativePlace": "安徽阜阳",
          "ethnicity": "汉族",
          "education": "中专",
          "marital": "未婚",
          "fertility": "未育",
          "childrenCount": 0,
          "phone": "134****6789",
          "idType": "身份证",
          "idNumber": "",
          "idUntil": "2030-06-09",
          "idFront": "",
          "idBack": "",
          "address": "上海市闵行区龙柏新村 200 号 501",
          "avatar": "",
          "jobs": [
            "月嫂",
            "育婴师"
          ],
          "employment": "劳务合作",
          "employmentSub": "合作制",
          "depositStatus": "",
          "status": "在册",
          "statusChangedAt": "2024-05-06",
          "archiveCreatedAt": "2024-05-06",
          "area": "上海 · 闵行",
          "employmentNote": "按单结算；不接住家与夜间带睡",
          "bio": "安徽阜阳人，入行 4 年，先从育婴师做起再补了月嫂。月子餐营养搭配是强项，日常带娃以观察和记录为主。目前不接住家与夜间带睡，白天单更合适。",
          "bioTags": [
            "双岗新人",
            "学习快"
          ],
          "emergencyContact": "孙强",
          "emergencyPhone": "133****6666",
          "emergencyRelation": "父母",
          "smoke": true,
          "petFear": "可接受圈养宠物",
          "driving": "电动自行车",
          "languages": [
            "普通话"
          ],
          "cuisines": [
            "湘菜",
            "家常菜"
          ],
          "exams": [
            {
              "name": "乙肝",
              "until": "2027-01-20"
            },
            {
              "name": "艾滋",
              "until": "2027-01-20"
            },
            {
              "name": "梅毒",
              "until": "2026-10-31"
            },
            {
              "name": "白带",
              "until": "2026-12-31"
            },
            {
              "name": "胸透",
              "until": "2027-02-15"
            }
          ],
          "examPhotos": [],
          "certs": [
            {
              "name": "母婴护理师证",
              "photos": []
            },
            {
              "name": "育婴员证",
              "photos": [
                "证书照片 1"
              ]
            }
          ],
          "bankName": "招商银行",
          "bankCard": "**** 6789",
          "walletOpened": false,
          "payeeName": "孙丽",
          "salaryByProxy": false,
          "payeeIdNumber": "",
          "payeePhone": "",
          "payeeIdFront": "",
          "payeeIdBack": "",
          "delegateFile": "",
          "hireDate": "2024-05-06",
          "hireChannel": "自招",
          "referrerName": "",
          "lifePhotos": [
            "生活照 1"
          ],
          "workHistory": [
            {
              "period": "2020 ~ 2022",
              "company": "阜阳某家政",
              "role": "育婴师",
              "note": "入行带娃"
            },
            {
              "period": "2022-03 ~ 2024-04",
              "company": "上海某家庭",
              "role": "月嫂 / 育婴师",
              "note": "白天单为主"
            },
            {
              "period": "2024-05 ~ 至今",
              "company": "氧阁",
              "role": "月嫂 / 育婴师",
              "note": "2024-05-06 入职"
            }
          ],
          "profiles": {
            "月嫂": {
              "proficiency": "熟手",
              "serviceLevel": "",
              "workYears": "4年",
              "serviceDays": 620,
              "managerTeacher": "周芸",
              "trainerTeacher": "陈秀英",
              "skills": [
                "母婴护理",
                "做饭好吃"
              ],
              "orderTypes": [
                "可接陪护单"
              ],
              "photos": [],
              "video": "",
              "resume": "4年月嫂经验，擅长月子餐营养搭配。",
              "reviews": [],
              "employment": "劳务合作",
              "referrerName": ""
            },
            "育婴师": {
              "proficiency": "新手",
              "serviceLevel": "",
              "workYears": "2年",
              "serviceDays": 90,
              "managerTeacher": "周芸",
              "trainerTeacher": "陈秀英",
              "skills": [
                "育婴",
                "母婴护理"
              ],
              "orderTypes": [
                "可接 1-3 岁"
              ],
              "photos": [],
              "video": "",
              "resume": "2年育婴师经验，擅长婴幼儿日常护理。",
              "reviews": [],
              "employment": "劳务合作",
              "referrerName": ""
            }
          },
          "code": "ACC-00006",
          "stopReason": "",
          "stopUntil": "",
          "examOrg": "",
          "examReportNo": ""
        },
        {
          "id": 7,
          "name": "张桂珍",
          "gender": "女",
          "birthDate": "1979-09-25",
          "zodiac": "羊",
          "constellation": "天秤座",
          "nativePlace": "黑龙江哈尔滨",
          "ethnicity": "汉族",
          "education": "初中",
          "marital": "离异",
          "fertility": "已育",
          "childrenCount": 1,
          "phone": "132****4477",
          "idType": "身份证",
          "idNumber": "310107197909251146",
          "idUntil": "2027-09-25",
          "idFront": "已上传（2019-11-11）",
          "idBack": "已上传（2019-11-11）",
          "address": "上海市虹口区四川北路 1000 号 5 号楼 702 室",
          "avatar": "",
          "jobs": [
            "养老护工"
          ],
          "employment": "劳务合作",
          "employmentSub": "签约制",
          "depositStatus": "已交",
          "status": "长期锁档",
          "statusChangedAt": "2026-10-01",
          "archiveCreatedAt": "2019-11-11",
          "area": "上海 · 虹口",
          "employmentNote": "劳务合作；长期病假中，康复后恢复派单",
          "bio": "黑龙江哈尔滨人，做养老护理 7 年，主要照护半失能与术后恢复期老人。2026 年 10 月起因病暂停派单，康复后可恢复在册。",
          "bioTags": [
            "认知症照护经验"
          ],
          "emergencyContact": "钱宏",
          "emergencyPhone": "131****8899",
          "emergencyRelation": "配偶",
          "smoke": false,
          "petFear": "怕猫",
          "driving": "无驾照",
          "languages": [
            "普通话"
          ],
          "cuisines": [
            "家常菜"
          ],
          "exams": [
            {
              "name": "乙肝",
              "until": "2026-08-31"
            },
            {
              "name": "艾滋",
              "until": "2026-08-31"
            },
            {
              "name": "梅毒",
              "until": "2026-11-30"
            },
            {
              "name": "白带",
              "until": "2026-12-31"
            },
            {
              "name": "胸透",
              "until": "2027-01-31"
            }
          ],
          "examPhotos": [],
          "certs": [
            {
              "name": "养老护理员证",
              "photos": []
            }
          ],
          "bankName": "交通银行",
          "bankCard": "**** 4477",
          "walletOpened": false,
          "payeeName": "张桂珍",
          "salaryByProxy": false,
          "payeeIdNumber": "",
          "payeePhone": "",
          "payeeIdFront": "已上传（2019-11-11）",
          "payeeIdBack": "已上传（2019-11-11）",
          "delegateFile": "",
          "hireDate": "2019-11-11",
          "hireChannel": "人力公司",
          "referrerName": "安康人力",
          "lifePhotos": [
            "生活照 1",
            "生活照 2"
          ],
          "workHistory": [
            {
              "period": "2012 ~ 2016",
              "company": "哈尔滨某医院",
              "role": "护工",
              "note": "术后与卧床照护"
            },
            {
              "period": "2016-08 ~ 2019-10",
              "company": "上海某养老院",
              "role": "护理员",
              "note": "半失能老人照护"
            },
            {
              "period": "2019-11 ~ 至今",
              "company": "氧阁",
              "role": "养老护工",
              "note": "2019-11-11 入职"
            }
          ],
          "profiles": {
            "养老护工": {
              "proficiency": "熟手",
              "serviceLevel": "",
              "workYears": "7年",
              "serviceDays": 1350,
              "managerTeacher": "何芳",
              "trainerTeacher": "赵玉兰",
              "skills": [
                "护士经验",
                "按摩",
                "卧床护理",
                "术后护理"
              ],
              "orderTypes": [
                "自理",
                "半失能"
              ],
              "photos": [],
              "video": "",
              "resume": "7年养老护理经验，2026 年 10 月起暂停派单。",
              "reviews": [],
              "employment": "劳务合作",
              "referrerName": "安康人力"
            }
          },
          "code": "ACC-00007",
          "stopReason": "",
          "stopUntil": "",
          "examOrg": "",
          "examReportNo": ""
        },
        {
          "id": 8,
          "name": "周秀兰",
          "gender": "女",
          "birthDate": "1978-03-15",
          "zodiac": "马",
          "constellation": "双鱼座",
          "nativePlace": "湖南衡阳",
          "ethnicity": "汉族",
          "education": "初中",
          "marital": "已婚",
          "fertility": "已育",
          "childrenCount": 2,
          "phone": "136****0008",
          "idType": "身份证",
          "idNumber": "310113197803152248",
          "idUntil": "2029-06-30",
          "idFront": "已上传（2019-05-20）",
          "idBack": "已上传（2019-05-20）",
          "address": "上海市宝山区牡丹江路 1250 弄 6 号 402",
          "avatar": "",
          "jobs": [
            "月嫂"
          ],
          "employment": "劳务合作",
          "employmentSub": "签约制",
          "depositStatus": "已交",
          "status": "在册",
          "statusChangedAt": "2019-05-20",
          "archiveCreatedAt": "2019-05-20",
          "area": "上海 · 宝山/杨浦",
          "employmentNote": "按单结算；可接长单，节假日可协商",
          "bio": "湖南衡阳人，做月嫂 8 年，带过 60 多个宝宝。擅长产后恢复指导、乳房护理和月子餐，做事细致，习惯把每天的喂养与睡眠记成日志给家属看。",
          "bioTags": [
            "产康手法好",
            "客户零投诉"
          ],
          "emergencyContact": "李建平",
          "emergencyPhone": "137****0008",
          "emergencyRelation": "配偶",
          "smoke": false,
          "petFear": "不怕",
          "driving": "有驾照，经验少",
          "languages": [
            "普通话"
          ],
          "cuisines": [
            "湘菜",
            "家常菜",
            "煲汤炖品"
          ],
          "exams": [
            {
              "name": "乙肝",
              "until": "2027-05-31"
            },
            {
              "name": "艾滋",
              "until": "2027-05-31"
            },
            {
              "name": "梅毒",
              "until": "2027-01-31"
            },
            {
              "name": "白带",
              "until": "2026-11-01"
            },
            {
              "name": "胸透",
              "until": "2027-03-31"
            }
          ],
          "examPhotos": [
            "体检报告 2026-04"
          ],
          "certs": [
            {
              "name": "母婴护理师证",
              "photos": [
                "证书照片 1",
                "证书照片 2"
              ]
            },
            {
              "name": "催乳师证",
              "photos": [
                "证书照片 1"
              ]
            }
          ],
          "bankName": "招商银行",
          "bankCard": "**** 0008",
          "walletOpened": true,
          "payeeName": "周秀兰",
          "salaryByProxy": false,
          "payeeIdNumber": "",
          "payeePhone": "",
          "payeeIdFront": "已上传（2019-05-20）",
          "payeeIdBack": "已上传（2019-05-20）",
          "delegateFile": "",
          "hireDate": "2019-05-20",
          "hireChannel": "老客户推荐",
          "referrerName": "周阿姨",
          "lifePhotos": [
            "生活照 1"
          ],
          "workHistory": [
            {
              "period": "2010 ~ 2014",
              "company": "衡阳某幼儿园",
              "role": "保育员",
              "note": "带娃基础"
            },
            {
              "period": "2014-06 ~ 2019-04",
              "company": "长沙某家政",
              "role": "月嫂",
              "note": "入行做月嫂"
            },
            {
              "period": "2019-05 ~ 至今",
              "company": "氧阁",
              "role": "月嫂（Y6）",
              "note": "2019-05-20 入职"
            }
          ],
          "profiles": {
            "月嫂": {
              "proficiency": "熟手",
              "serviceLevel": "Y6",
              "workYears": "8年",
              "serviceDays": 1210,
              "managerTeacher": "周芸",
              "trainerTeacher": "李桂枝",
              "skills": [
                "产康技能",
                "母婴护理",
                "乳房护理",
                "催乳",
                "做饭好吃",
                "早产"
              ],
              "orderTypes": [
                "可接长单(52天以上)",
                "可接陪护单"
              ],
              "photos": [
                "服务照片 1",
                "服务照片 2"
              ],
              "video": "已上传（2026-06-18）",
              "resume": "8年月嫂经验，擅长产后恢复、乳房护理与月子餐，可接 52 天以上长单。",
              "reviews": [
                {
                  "customer": "张女士",
                  "date": "2024.05.18",
                  "text": "月子餐好吃，乳房护理到位，出月子恢复得很好。",
                  "photos": [
                    "好评照片 1",
                    "好评照片 2"
                  ]
                }
              ],
              "employment": "劳务合作",
              "referrerName": "周阿姨"
            }
          },
          "code": "ACC-00008",
          "stopReason": "",
          "stopUntil": "",
          "examOrg": "",
          "examReportNo": ""
        },
        {
          "id": 9,
          "name": "吴桂芳",
          "gender": "女",
          "birthDate": "1989-09-08",
          "zodiac": "蛇",
          "constellation": "处女座",
          "nativePlace": "广西南宁",
          "ethnicity": "壮族",
          "education": "高中",
          "marital": "已婚",
          "fertility": "已育",
          "childrenCount": 1,
          "phone": "135****0009",
          "idType": "身份证",
          "idNumber": "310106198909082260",
          "idUntil": "2030-03-18",
          "idFront": "已上传（2022-07-01）",
          "idBack": "已上传（2022-07-01）",
          "address": "上海市静安区共和新路 2300 号 3 号楼 1101",
          "avatar": "",
          "jobs": [
            "月嫂",
            "育婴师"
          ],
          "employment": "员工制",
          "employmentSub": "",
          "depositStatus": "",
          "status": "在册",
          "statusChangedAt": "2022-07-01",
          "archiveCreatedAt": "2022-07-01",
          "area": "上海 · 静安/黄浦",
          "employmentNote": "员工制，五险由公司缴纳；月嫂档期满时可转育婴师",
          "bio": "广西南宁人，先做育婴师后转月嫂，两条线都带过。性格温和，擅长新生儿护理和 0-3 岁早教，普通话与粤语都能沟通。",
          "bioTags": [
            "月嫂育婴双岗",
            "可接陪护单"
          ],
          "emergencyContact": "黄志强",
          "emergencyPhone": "139****0009",
          "emergencyRelation": "配偶",
          "smoke": false,
          "petFear": "怕狗",
          "driving": "有驾照，摩托车",
          "languages": [
            "普通话",
            "粤语"
          ],
          "cuisines": [
            "粤菜",
            "家常菜"
          ],
          "exams": [
            {
              "name": "乙肝",
              "until": "2027-04-30"
            },
            {
              "name": "艾滋",
              "until": "2027-04-30"
            },
            {
              "name": "梅毒",
              "until": "2026-12-31"
            },
            {
              "name": "白带",
              "until": "2026-10-20"
            },
            {
              "name": "胸透",
              "until": "2027-02-28"
            }
          ],
          "examPhotos": [
            "体检报告 2026-05"
          ],
          "certs": [
            {
              "name": "母婴护理师证",
              "photos": [
                "证书照片 1"
              ]
            },
            {
              "name": "育婴员证",
              "photos": [
                "证书照片 1",
                "证书照片 2"
              ]
            },
            {
              "name": "产康师证",
              "photos": []
            }
          ],
          "bankName": "招商银行",
          "bankCard": "**** 0009",
          "walletOpened": true,
          "payeeName": "吴桂芳",
          "salaryByProxy": false,
          "payeeIdNumber": "",
          "payeePhone": "",
          "payeeIdFront": "已上传（2022-07-01）",
          "payeeIdBack": "已上传（2022-07-01）",
          "delegateFile": "",
          "hireDate": "2022-07-01",
          "hireChannel": "人力公司",
          "referrerName": "优仕人力",
          "lifePhotos": [
            "生活照 1",
            "生活照 2"
          ],
          "workHistory": [
            {
              "period": "2016 ~ 2018",
              "company": "南宁某幼儿园",
              "role": "保育员",
              "note": "早教基础"
            },
            {
              "period": "2018-06 ~ 2022-06",
              "company": "上海某家政",
              "role": "育婴师 / 月嫂",
              "note": "两条线都带过"
            },
            {
              "period": "2022-07 ~ 至今",
              "company": "氧阁",
              "role": "月嫂（Y5）/ 育婴师",
              "note": "2022-07-01 入职"
            }
          ],
          "profiles": {
            "月嫂": {
              "proficiency": "熟手",
              "serviceLevel": "Y5",
              "workYears": "6年",
              "serviceDays": 1080,
              "managerTeacher": "红姐",
              "trainerTeacher": "刘姐",
              "skills": [
                "母婴护理",
                "宝宝常见疾病和预防",
                "做饭好吃",
                "双胎",
                "早产"
              ],
              "orderTypes": [
                "可接双胎"
              ],
              "photos": [
                "服务照片 1",
                "服务照片 2"
              ],
              "video": "",
              "resume": "6年月嫂经验，擅长双胎与早产儿护理。",
              "reviews": [
                {
                  "customer": "黄女士",
                  "date": "2023.08.22",
                  "text": "双胎也带得井井有条，夜里轮班安排合理，我们全家都满意。",
                  "photos": [
                    "好评照片 1"
                  ]
                }
              ],
              "employment": "员工制",
              "referrerName": "优仕人力"
            },
            "育婴师": {
              "proficiency": "熟手",
              "serviceLevel": "",
              "workYears": "4年",
              "serviceDays": 540,
              "managerTeacher": "红姐",
              "trainerTeacher": "刘洋",
              "skills": [
                "育婴",
                "母婴护理",
                "教师经验"
              ],
              "orderTypes": [
                "可接 6-12 月",
                "可接 1-3 岁",
                "可接早产儿"
              ],
              "photos": [],
              "video": "",
              "resume": "4年育婴师经验，擅长 0-3 岁早教与辅食。",
              "reviews": [
                {
                  "customer": "陈女士",
                  "date": "2022.10.09",
                  "text": "带 2 岁宝宝很有耐心，早教游戏多，孩子每天都开心。",
                  "photos": []
                }
              ],
              "employment": "员工制",
              "referrerName": "优仕人力"
            }
          },
          "code": "ACC-00009",
          "stopReason": "",
          "stopUntil": "",
          "examOrg": "",
          "examReportNo": ""
        },
        {
          "id": 10,
          "name": "郑爱萍",
          "gender": "女",
          "birthDate": "1995-12-02",
          "zodiac": "猪",
          "constellation": "射手座",
          "nativePlace": "河南周口",
          "ethnicity": "汉族",
          "education": "中专",
          "marital": "未婚",
          "fertility": "未育",
          "childrenCount": 0,
          "phone": "137****0010",
          "idType": "身份证",
          "idNumber": "411602199512023365",
          "idUntil": "2030-12-02",
          "idFront": "已上传（2026-09-20）",
          "idBack": "已上传（2026-09-20）",
          "address": "上海市嘉定区江桥镇金运路 199 号 8 号楼 502",
          "avatar": "",
          "jobs": [
            "育婴师"
          ],
          "employment": "劳务合作",
          "employmentSub": "签约制",
          "depositStatus": "未交",
          "status": "待培训",
          "statusChangedAt": "2026-09-20",
          "archiveCreatedAt": "2026-09-20",
          "area": "上海 · 嘉定",
          "employmentNote": "新入册，待培训后安排上户",
          "bio": "河南周口人，中专学历，之前在医院做过护理员，喜欢小孩。刚入册，正在参加育婴师培训。",
          "bioTags": [
            "持育婴员证",
            "辅食与早教做得细",
            "接受异地单"
          ],
          "emergencyContact": "郑国强",
          "emergencyPhone": "138****0010",
          "emergencyRelation": "父母",
          "smoke": false,
          "petFear": "不怕",
          "driving": "电动自行车",
          "languages": [
            "普通话"
          ],
          "cuisines": [
            "家常菜"
          ],
          "exams": [
            {
              "name": "乙肝",
              "until": "2027-01-01"
            },
            {
              "name": "艾滋",
              "until": "2027-01-01"
            },
            {
              "name": "梅毒",
              "until": ""
            },
            {
              "name": "白带",
              "until": ""
            },
            {
              "name": "胸透",
              "until": ""
            }
          ],
          "examPhotos": [],
          "certs": [
            {
              "name": "育婴员证",
              "photos": []
            }
          ],
          "bankName": "建设银行",
          "bankCard": "**** 0010",
          "walletOpened": false,
          "payeeName": "郑爱萍",
          "salaryByProxy": false,
          "payeeIdNumber": "",
          "payeePhone": "",
          "payeeIdFront": "已上传（2026-09-20）",
          "payeeIdBack": "已上传（2026-09-20）",
          "delegateFile": "",
          "hireDate": "2026-09-20",
          "hireChannel": "渠道公司",
          "referrerName": "某渠道公司",
          "lifePhotos": [
            "生活照 1",
            "生活照 2"
          ],
          "workHistory": [
            {
              "period": "2021 ~ 2024",
              "company": "周口某医院",
              "role": "护理员",
              "note": "基础护理经验"
            },
            {
              "period": "2024-06 ~ 2026-08",
              "company": "郑州某家政",
              "role": "育婴师助理",
              "note": "跟单学习"
            },
            {
              "period": "2026-09 ~ 至今",
              "company": "氧阁",
              "role": "育婴师",
              "note": "2026-09-20 入职"
            }
          ],
          "profiles": {
            "育婴师": {
              "proficiency": "新手",
              "serviceLevel": "",
              "workYears": "1年",
              "serviceDays": 0,
              "managerTeacher": "周芸",
              "trainerTeacher": "刘洋",
              "skills": [
                "育婴",
                "母婴护理"
              ],
              "orderTypes": [
                "可接 1-3 岁"
              ],
              "photos": [],
              "video": "",
              "resume": "1年育婴经验，正在参加公司育婴师培训。",
              "reviews": [],
              "employment": "劳务合作",
              "referrerName": "某渠道公司"
            }
          },
          "code": "ACC-00010",
          "stopReason": "",
          "stopUntil": "",
          "examOrg": "",
          "examReportNo": ""
        },
        {
          "id": 11,
          "name": "胡玉兰",
          "gender": "女",
          "birthDate": "1983-06-21",
          "zodiac": "猪",
          "constellation": "双子座",
          "nativePlace": "四川成都",
          "ethnicity": "汉族",
          "education": "高中",
          "marital": "离异",
          "fertility": "已育",
          "childrenCount": 1,
          "phone": "138****0011",
          "idType": "身份证",
          "idNumber": "310107198306214428",
          "idUntil": "2028-10-12",
          "idFront": "已上传（2018-03-12）",
          "idBack": "已上传（2018-03-12）",
          "address": "上海市普陀区真北路 988 号 12 号楼 603",
          "avatar": "",
          "jobs": [
            "养老护工"
          ],
          "employment": "员工制",
          "employmentSub": "",
          "depositStatus": "",
          "status": "在册",
          "statusChangedAt": "2018-03-12",
          "archiveCreatedAt": "2018-03-12",
          "area": "上海 · 普陀/长宁",
          "employmentNote": "员工制；可接居家与养老院单",
          "bio": "四川成都人，做养老护理 10 年。擅长卧床老人照护、康复训练与按摩，脾气好、有耐心，家属沟通顺畅。",
          "bioTags": [
            "术后护理细",
            "家属沟通好"
          ],
          "emergencyContact": "胡小燕",
          "emergencyPhone": "139****0011",
          "emergencyRelation": "子女",
          "smoke": false,
          "petFear": "可接受圈养宠物",
          "driving": "无驾照",
          "languages": [
            "普通话",
            "四川话"
          ],
          "cuisines": [
            "川菜",
            "家常菜"
          ],
          "exams": [
            {
              "name": "乙肝",
              "until": "2026-09-01"
            },
            {
              "name": "艾滋",
              "until": "2027-03-31"
            },
            {
              "name": "梅毒",
              "until": "2027-05-31"
            },
            {
              "name": "白带",
              "until": "2027-01-31"
            },
            {
              "name": "胸透",
              "until": "2027-04-30"
            }
          ],
          "examPhotos": [
            "体检报告 2026-03",
            "体检报告 2026-03 复查"
          ],
          "certs": [
            {
              "name": "养老护理员证",
              "photos": [
                "证书照片 1"
              ]
            },
            {
              "name": "医疗护理员证",
              "photos": []
            }
          ],
          "bankName": "工商银行",
          "bankCard": "**** 0011",
          "walletOpened": true,
          "payeeName": "胡玉兰",
          "salaryByProxy": false,
          "payeeIdNumber": "",
          "payeePhone": "",
          "payeeIdFront": "已上传（2018-03-12）",
          "payeeIdBack": "已上传（2018-03-12）",
          "delegateFile": "",
          "hireDate": "2018-03-12",
          "hireChannel": "人力公司",
          "referrerName": "安康人力",
          "lifePhotos": [
            "生活照 1"
          ],
          "workHistory": [
            {
              "period": "2008 ~ 2012",
              "company": "成都某医院",
              "role": "陪护",
              "note": "病房陪护"
            },
            {
              "period": "2012-05 ~ 2018-02",
              "company": "上海某养老院",
              "role": "护理员",
              "note": "失能老人照护"
            },
            {
              "period": "2018-03 ~ 至今",
              "company": "氧阁",
              "role": "养老护工",
              "note": "2018-03-12 入职"
            }
          ],
          "profiles": {
            "养老护工": {
              "proficiency": "熟手",
              "serviceLevel": "",
              "workYears": "10年",
              "serviceDays": 990,
              "managerTeacher": "何芳",
              "trainerTeacher": "赵玉兰",
              "skills": [
                "老年康复护理",
                "卧床护理",
                "按摩",
                "中医护理"
              ],
              "orderTypes": [
                "自理",
                "半失能",
                "失能"
              ],
              "photos": [
                "服务照片 1"
              ],
              "video": "",
              "resume": "10年养老护理经验，擅长卧床照护与康复训练。",
              "reviews": [
                {
                  "customer": "孙女士",
                  "date": "2024.01.15",
                  "text": "照顾半失能父亲很细心，按摩和康复训练都做得好。",
                  "photos": []
                }
              ],
              "employment": "员工制",
              "referrerName": "安康人力"
            }
          },
          "code": "ACC-00011",
          "stopReason": "",
          "stopUntil": "",
          "examOrg": "",
          "examReportNo": ""
        },
        {
          "id": 12,
          "name": "高秀珍",
          "gender": "女",
          "birthDate": "1971-11-11",
          "zodiac": "猪",
          "constellation": "天蝎座",
          "nativePlace": "江苏盐城",
          "ethnicity": "汉族",
          "education": "初中",
          "marital": "丧偶",
          "fertility": "已育",
          "childrenCount": 3,
          "phone": "139****0012",
          "idType": "身份证",
          "idNumber": "310108197111113342",
          "idUntil": "2027-06-30",
          "idFront": "已上传（2017-06-05）",
          "idBack": "已上传（2017-06-05）",
          "address": "上海市闵行区莘松路 380 弄 9 号 201",
          "avatar": "",
          "jobs": [
            "养老护工"
          ],
          "employment": "劳务合作",
          "employmentSub": "签约制",
          "depositStatus": "已交",
          "status": "长期锁档",
          "statusChangedAt": "2026-09-01",
          "archiveCreatedAt": "2017-06-05",
          "area": "上海 · 闵行",
          "employmentNote": "劳务合作；腰椎治疗中，暂停派单",
          "bio": "江苏盐城人，做养老护理 7 年，主要照护半失能与术后老人。做事稳当，2026 年 9 月起因腰椎治疗暂停派单。",
          "bioTags": [
            "卧床护理稳",
            "养老年限最长"
          ],
          "emergencyContact": "高建华",
          "emergencyPhone": "137****0012",
          "emergencyRelation": "兄弟姐妹",
          "smoke": false,
          "petFear": "怕猫",
          "driving": "无驾照",
          "languages": [
            "普通话"
          ],
          "cuisines": [
            "江浙菜",
            "家常菜"
          ],
          "exams": [
            {
              "name": "乙肝",
              "until": "2026-06-30"
            },
            {
              "name": "艾滋",
              "until": "2026-06-30"
            },
            {
              "name": "梅毒",
              "until": "2026-11-30"
            },
            {
              "name": "白带",
              "until": "2026-12-31"
            },
            {
              "name": "胸透",
              "until": "2027-02-28"
            }
          ],
          "examPhotos": [],
          "certs": [
            {
              "name": "养老护理员证",
              "photos": [
                "证书照片 1"
              ]
            },
            {
              "name": "急救员证",
              "photos": []
            }
          ],
          "bankName": "交通银行",
          "bankCard": "**** 0012",
          "walletOpened": false,
          "payeeName": "高秀珍",
          "salaryByProxy": false,
          "payeeIdNumber": "",
          "payeePhone": "",
          "payeeIdFront": "已上传（2017-06-05）",
          "payeeIdBack": "已上传（2017-06-05）",
          "delegateFile": "",
          "hireDate": "2017-06-05",
          "hireChannel": "人力公司",
          "referrerName": "安康人力",
          "lifePhotos": [
            "生活照 1"
          ],
          "workHistory": [
            {
              "period": "2010 ~ 2015",
              "company": "盐城某医院",
              "role": "护工",
              "note": "基础照护"
            },
            {
              "period": "2015-03 ~ 2017-05",
              "company": "上海某养老院",
              "role": "护理员",
              "note": "半失能老人照护"
            },
            {
              "period": "2017-06 ~ 至今",
              "company": "氧阁",
              "role": "养老护工",
              "note": "2017-06-05 入职"
            }
          ],
          "profiles": {
            "养老护工": {
              "proficiency": "熟手",
              "serviceLevel": "",
              "workYears": "7年",
              "serviceDays": 1620,
              "managerTeacher": "何芳",
              "trainerTeacher": "赵玉兰",
              "skills": [
                "卧床护理",
                "术后护理",
                "按摩"
              ],
              "orderTypes": [
                "半失能",
                "失能"
              ],
              "photos": [],
              "video": "",
              "resume": "7年养老护理经验，2026 年 9 月起暂停派单。",
              "reviews": [],
              "employment": "劳务合作",
              "referrerName": "安康人力"
            }
          },
          "code": "ACC-00012",
          "stopReason": "",
          "stopUntil": "",
          "examOrg": "",
          "examReportNo": ""
        },
        {
          "id": 13,
          "name": "宋玉梅",
          "gender": "女",
          "birthDate": "1992-04-05",
          "zodiac": "猴",
          "constellation": "白羊座",
          "nativePlace": "安徽合肥",
          "ethnicity": "汉族",
          "education": "大专",
          "marital": "已婚",
          "fertility": "未育",
          "childrenCount": 0,
          "phone": "135****0013",
          "idType": "身份证",
          "idNumber": "34010419920405332X",
          "idUntil": "2030-09-18",
          "idFront": "已上传（2026-09-10）",
          "idBack": "已上传（2026-09-10）",
          "address": "上海市松江区文诚路 500 弄 18 号 901",
          "avatar": "",
          "jobs": [
            "育婴师"
          ],
          "employment": "劳务合作",
          "employmentSub": "合作制",
          "depositStatus": "",
          "status": "培训中",
          "statusChangedAt": "2026-09-10",
          "archiveCreatedAt": "2026-09-10",
          "area": "上海 · 松江",
          "employmentNote": "培训中，预计 10 月底结业",
          "bio": "安徽合肥人，大专学历，做过幼儿园老师，喜欢孩子。正在参加育婴师培训，结业后可接 1-3 岁带娃单。",
          "bioTags": [
            "早教出身",
            "会写每日观察记录",
            "带睡精力好"
          ],
          "emergencyContact": "宋志强",
          "emergencyPhone": "136****0013",
          "emergencyRelation": "配偶",
          "smoke": false,
          "petFear": "可接受圈养宠物",
          "driving": "有驾照，没开过",
          "languages": [
            "普通话"
          ],
          "cuisines": [
            "家常菜",
            "面食点心"
          ],
          "exams": [
            {
              "name": "乙肝",
              "until": "2027-03-01"
            },
            {
              "name": "艾滋",
              "until": "2027-03-01"
            },
            {
              "name": "梅毒",
              "until": ""
            },
            {
              "name": "白带",
              "until": ""
            },
            {
              "name": "胸透",
              "until": ""
            }
          ],
          "examPhotos": [
            "体检报告 2026-09"
          ],
          "certs": [
            {
              "name": "育婴员证",
              "photos": []
            }
          ],
          "bankName": "招商银行",
          "bankCard": "**** 0013",
          "walletOpened": false,
          "payeeName": "宋玉梅",
          "salaryByProxy": false,
          "payeeIdNumber": "",
          "payeePhone": "",
          "payeeIdFront": "已上传（2026-09-10）",
          "payeeIdBack": "已上传（2026-09-10）",
          "delegateFile": "",
          "hireDate": "2026-09-10",
          "hireChannel": "自招",
          "referrerName": "",
          "lifePhotos": [
            "生活照 1",
            "生活照 2"
          ],
          "workHistory": [
            {
              "period": "2015 ~ 2019",
              "company": "合肥某幼儿园",
              "role": "幼师",
              "note": "学前教育经验"
            },
            {
              "period": "2019-08 ~ 2026-08",
              "company": "合肥某家庭",
              "role": "育儿嫂",
              "note": "1-3 岁带养"
            },
            {
              "period": "2026-09 ~ 至今",
              "company": "氧阁",
              "role": "育婴师",
              "note": "2026-09-10 入职，培训中"
            }
          ],
          "profiles": {
            "育婴师": {
              "proficiency": "新手",
              "serviceLevel": "",
              "workYears": "1年",
              "serviceDays": 60,
              "managerTeacher": "周芸",
              "trainerTeacher": "刘洋",
              "skills": [
                "育婴",
                "教师经验"
              ],
              "orderTypes": [
                "可接 1-3 岁"
              ],
              "photos": [],
              "video": "",
              "resume": "幼师背景，正在参加育婴师培训。",
              "reviews": [],
              "employment": "劳务合作",
              "referrerName": ""
            }
          },
          "code": "ACC-00013",
          "stopReason": "",
          "stopUntil": "",
          "examOrg": "",
          "examReportNo": ""
        },
        {
          "id": 14,
          "name": "冯秀英",
          "gender": "女",
          "birthDate": "1980-08-19",
          "zodiac": "猴",
          "constellation": "狮子座",
          "nativePlace": "湖北武汉",
          "ethnicity": "汉族",
          "education": "初中",
          "marital": "已婚",
          "fertility": "已育",
          "childrenCount": 1,
          "phone": "133****0014",
          "idType": "身份证",
          "idNumber": "310115198008194425",
          "idUntil": "2027-12-31",
          "idFront": "已上传（2018-02-26）",
          "idBack": "已上传（2018-02-26）",
          "address": "上海市浦东新区川沙路 1800 弄 5 号 302",
          "avatar": "",
          "jobs": [
            "月嫂"
          ],
          "employment": "劳务合作",
          "employmentSub": "签约制",
          "depositStatus": "已退",
          "status": "离职",
          "statusChangedAt": "2026-08-31",
          "archiveCreatedAt": "2018-02-26",
          "area": "上海 · 浦东",
          "employmentNote": "2026-08 因家庭原因离职，档案归档保留",
          "bio": "湖北武汉人，做月嫂 7 年，擅长新生儿护理与月子餐。2026 年 8 月因家庭原因离职，档案保留备查。",
          "bioTags": [
            "历史口碑好"
          ],
          "emergencyContact": "刘志刚",
          "emergencyPhone": "134****0014",
          "emergencyRelation": "配偶",
          "smoke": false,
          "petFear": "怕猫",
          "driving": "电动自行车",
          "languages": [
            "普通话"
          ],
          "cuisines": [
            "家常菜",
            "煲汤炖品"
          ],
          "exams": [
            {
              "name": "乙肝",
              "until": "2026-08-31"
            },
            {
              "name": "艾滋",
              "until": "2026-08-31"
            },
            {
              "name": "梅毒",
              "until": "2026-08-31"
            },
            {
              "name": "白带",
              "until": "2026-08-31"
            },
            {
              "name": "胸透",
              "until": "2026-08-31"
            }
          ],
          "examPhotos": [
            "体检报告 2026-06"
          ],
          "certs": [
            {
              "name": "母婴护理师证",
              "photos": [
                "证书照片 1"
              ]
            },
            {
              "name": "催乳师证",
              "photos": [
                "证书照片 1"
              ]
            }
          ],
          "bankName": "建设银行",
          "bankCard": "**** 0014",
          "walletOpened": true,
          "payeeName": "冯秀英",
          "salaryByProxy": false,
          "payeeIdNumber": "",
          "payeePhone": "",
          "payeeIdFront": "已上传（2018-02-26）",
          "payeeIdBack": "已上传（2018-02-26）",
          "delegateFile": "",
          "hireDate": "2018-02-26",
          "hireChannel": "自招",
          "referrerName": "",
          "lifePhotos": [
            "生活照 1"
          ],
          "workHistory": [
            {
              "period": "2011 ~ 2015",
              "company": "武汉某家政",
              "role": "月嫂",
              "note": "入行做月嫂"
            },
            {
              "period": "2015-06 ~ 2018-01",
              "company": "上海某月子中心",
              "role": "月嫂",
              "note": "中心带单"
            },
            {
              "period": "2018-02 ~ 2026-08",
              "company": "氧阁",
              "role": "月嫂（Y5）",
              "note": "2018-02-26 入职，2026-08 离职"
            }
          ],
          "profiles": {
            "月嫂": {
              "proficiency": "熟手",
              "serviceLevel": "Y5",
              "workYears": "7年",
              "serviceDays": 1300,
              "managerTeacher": "周芸",
              "trainerTeacher": "李桂枝",
              "skills": [
                "母婴护理",
                "做饭好吃",
                "催乳"
              ],
              "orderTypes": [
                "只接26天单"
              ],
              "photos": [
                "服务照片 1"
              ],
              "video": "",
              "resume": "7年月嫂经验，2026 年 8 月离职。",
              "reviews": [],
              "employment": "劳务合作",
              "referrerName": ""
            }
          },
          "code": "ACC-00014",
          "stopReason": "",
          "stopUntil": "",
          "examOrg": "",
          "examReportNo": ""
        },
        {
          "id": 15,
          "name": "马丽娟",
          "gender": "女",
          "birthDate": "1987-02-14",
          "zodiac": "兔",
          "constellation": "水瓶座",
          "nativePlace": "广东汕头",
          "ethnicity": "汉族",
          "education": "高中",
          "marital": "已婚",
          "fertility": "已育",
          "childrenCount": 2,
          "phone": "132****0015",
          "idType": "身份证",
          "idNumber": "440305198702143367",
          "idUntil": "2030-05-09",
          "idFront": "已上传（2023-04-18）",
          "idBack": "已上传（2023-04-18）",
          "address": "深圳市龙岗区布吉街道百合星城 3 栋 1502",
          "avatar": "",
          "jobs": [
            "月嫂",
            "养老护工"
          ],
          "employment": "劳务合作",
          "employmentSub": "签约制",
          "depositStatus": "已交",
          "status": "在册",
          "statusChangedAt": "2023-04-18",
          "archiveCreatedAt": "2023-04-18",
          "area": "深圳 · 龙岗/罗湖",
          "employmentNote": "按单结算；月嫂与养老单都接，深圳关内优先",
          "bio": "广东汕头人，做月嫂 2 年、养老护理 2 年，能照顾宝宝也能照顾老人。性格开朗，普通话与粤语都能沟通。",
          "bioTags": [
            "双岗新人",
            "可接自理老人"
          ],
          "emergencyContact": "陈海生",
          "emergencyPhone": "135****0015",
          "emergencyRelation": "配偶",
          "smoke": false,
          "petFear": "不怕",
          "driving": "有驾照，经验少",
          "languages": [
            "普通话",
            "粤语"
          ],
          "cuisines": [
            "粤菜",
            "煲汤炖品"
          ],
          "exams": [
            {
              "name": "乙肝",
              "until": "2027-06-30"
            },
            {
              "name": "艾滋",
              "until": "2027-06-30"
            },
            {
              "name": "梅毒",
              "until": "2026-10-30"
            },
            {
              "name": "白带",
              "until": "2027-01-31"
            },
            {
              "name": "胸透",
              "until": "2027-03-31"
            }
          ],
          "examPhotos": [
            "体检报告 2026-05"
          ],
          "certs": [
            {
              "name": "母婴护理师证",
              "photos": [
                "证书照片 1"
              ]
            },
            {
              "name": "养老护理员证",
              "photos": []
            }
          ],
          "bankName": "招商银行",
          "bankCard": "**** 0015",
          "walletOpened": false,
          "payeeName": "马丽娟",
          "salaryByProxy": false,
          "payeeIdNumber": "",
          "payeePhone": "",
          "payeeIdFront": "已上传（2023-04-18）",
          "payeeIdBack": "已上传（2023-04-18）",
          "delegateFile": "",
          "hireDate": "2023-04-18",
          "hireChannel": "渠道公司",
          "referrerName": "某人力公司",
          "lifePhotos": [
            "生活照 1"
          ],
          "workHistory": [
            {
              "period": "2019 ~ 2021",
              "company": "汕头某家政",
              "role": "月嫂",
              "note": "入行做月嫂"
            },
            {
              "period": "2021-03 ~ 2023-03",
              "company": "深圳某养老院",
              "role": "护理员",
              "note": "养老照护经验"
            },
            {
              "period": "2023-04 ~ 至今",
              "company": "氧阁",
              "role": "月嫂（Y3）/ 养老护工",
              "note": "2023-04-18 入职"
            }
          ],
          "profiles": {
            "月嫂": {
              "proficiency": "新手",
              "serviceLevel": "Y3",
              "workYears": "2年",
              "serviceDays": 120,
              "managerTeacher": "红姐",
              "trainerTeacher": "张阿姨",
              "skills": [
                "母婴护理",
                "做饭好吃"
              ],
              "orderTypes": [
                "只接26天单"
              ],
              "photos": [
                "服务照片 1"
              ],
              "video": "",
              "resume": "2年月嫂经验，擅长日常护理与月子餐。",
              "reviews": [
                {
                  "customer": "林女士",
                  "date": "2024.09.30",
                  "text": "年轻有活力，月子餐和宝宝护理都认真学、认真做。",
                  "photos": []
                }
              ],
              "employment": "劳务合作",
              "referrerName": "某人力公司"
            },
            "养老护工": {
              "proficiency": "新手",
              "serviceLevel": "",
              "workYears": "2年",
              "serviceDays": 45,
              "managerTeacher": "何芳",
              "trainerTeacher": "赵玉兰",
              "skills": [
                "卧床护理",
                "按摩"
              ],
              "orderTypes": [
                "自理",
                "半失能"
              ],
              "photos": [],
              "video": "",
              "resume": "2年养老护理经验，可接自理与半失能老人。",
              "reviews": [],
              "employment": "劳务合作",
              "referrerName": "某人力公司"
            }
          },
          "code": "ACC-00015",
          "stopReason": "",
          "stopUntil": "",
          "examOrg": "",
          "examReportNo": ""
        }
      ];  // 档案落在跨页存储（localStorage，受限环境自动降级内存），建档与编辑才能跨页面留存
  // ⚠️ 改上面 STAFF_SEED 时，同步把 STAFF_SEED_VER 换个值，否则已存过档的浏览器会继续读旧数据
  const STAFF_SEED_VER = '2026-10-23d';
  const staffStore = (typeof SharedStore !== 'undefined') ? SharedStore : null;
  const storedStaff = staffStore ? staffStore.loadStore('ymStaff', null) : null;
  const STAFF = (storedStaff && storedStaff.ver === STAFF_SEED_VER && Array.isArray(storedStaff.list)) ? storedStaff.list : deep(STAFF_SEED);
  if (staffStore) staffStore.saveStore('ymStaff', { ver: STAFF_SEED_VER, list: STAFF });
  const saveStaffStore = () => { if (staffStore) staffStore.saveStore('ymStaff', { ver: STAFF_SEED_VER, list: STAFF }); };
  // 建档或就地编辑后回写，其它页面据此读取
  const upsertStaff = (obj) => {
    const i = STAFF.findIndex(s => s.id === obj.id);
    if (i > -1) STAFF[i] = deep(obj); else STAFF.push(deep(obj));
    saveStaffStore();
    return deep(obj);
  };
  const nextStaffId = () => STAFF.reduce((m, s) => Math.max(m, s.id), 0) + 1;

  // 当前级别体系：只有月嫂有级别（Y3–Y7，单选），育婴师与养老护工暂无级别
  const JOB_LEVELS = { '月嫂': ['Y3', 'Y4', 'Y5', 'Y6', 'Y7'], '育婴师': [], '养老护工': [] };

  const staffList = () => clone(STAFF);
  const staffByName = (name) => STAFF.find(s => s.name === name) || null;
  const ageOf = (birth) => {
    if (!birth) return 0;
    const b = new Date(birth);
    if (isNaN(b.getTime())) return 0;
    const now = new Date();
    let a = now.getFullYear() - b.getFullYear();
    const m = now.getMonth() - b.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < b.getDate())) a--;
    return a;
  };
  // 证件到期：已过期 expired / 30 天内到期 expiring / 其余 ok（days = 距到期天数，负数为已过期）
  const certExpiry = (until) => {
    if (!until) return { state: 'none', text: '未登记', days: null };
    const d = new Date(until);
    if (isNaN(d.getTime())) return { state: 'none', text: '未登记', days: null };
    const days = Math.ceil((d.getTime() - Date.now()) / 86400000);
    if (days < 0) return { state: 'expired', text: '已过期 ' + until, days };
    if (days <= 30) return { state: 'expiring', text: until + ' 到期（剩 ' + days + ' 天）', days };
    return { state: 'ok', text: until, days };
  };
  // 合同丙方候选：证件号来自档案，工作状态非「在册」的不进候选
  const caregiverRoster = () => STAFF.filter(s => s.status === '在册')
    .map(s => ({ name: s.name, jobs: [...s.jobs], idNumber: s.idNumber }));
  // 排期表人员行：年龄按出生日期算，岗位标签逐岗带该岗位当前级别（无级别体系的岗位只出岗位名）
  const scheduleStaffView = () => STAFF.map(s => ({
    id: s.id, name: s.name, phone: s.phone, status: s.status, employment: s.employment,
    age: ageOf(s.birthDate),
    area: s.area || '',
    tags: s.jobs.map(j => ({ job: j, serviceLevel: (s.profiles[j] || {}).serviceLevel || '' }))
  }));
  // 订单档期行上的人员标签：按人员 ID 从档案实时派生，不在订单里另存一份级别
  const staffTagsById = (id) => {
    const s = STAFF.find(x => x.id === id);
    if (!s) return [];
    return s.jobs.map(j => ({ job: j, serviceLevel: (s.profiles[j] || {}).serviceLevel || '' }));
  };
  // 订单档期：一个订单可有多段（换人后原段保留）；人员标签从档案派生，当前段镜像到 schedule
  const normalizeOrderSchedules = () => {
    ORDERS.forEach(o => {
      if (!Array.isArray(o.schedules) || !o.schedules.length) {
        const s = o.schedule;
        o.schedules = s ? [{
          ...s,
          id: s.id || (o.orderNo + '-1'),
          startDate: s.startDate || o.startDate || '',
          endDate: s.endDate || '',
          days: s.days || o.days || 0,
          isActive: s.isActive !== undefined ? s.isActive : s.status !== 'completed'
        }] : [];
      }
      o.schedules.forEach((s, i) => {
        if (!s.id) s.id = o.orderNo + '-' + (i + 1);
        if (!s.biz) s.biz = o.biz;
        if (s.startDate && s.endDate) s.period = s.startDate + ' ~ ' + s.endDate;
        if (s.isActive === undefined) s.isActive = s.status !== 'completed';
        if (s.staffId) s.staffTags = staffTagsById(s.staffId);
        if (!s.jobSnapshot && ['booked', 'serving', 'completed'].includes(s.status)) {
          const tag = (s.staffTags || []).find(t => t.job === o.biz) || (s.staffTags || [])[0];
          if (tag) { s.jobSnapshot = tag.job; s.levelSnapshot = tag.serviceLevel || ''; }
        }
        if (!s.lockExpireAt && s.status === 'locked' && s.lockTime) {
          const t = new Date(s.lockTime).getTime();
          if (!isNaN(t)) s.lockExpireAt = new Date(t + 24 * 3600 * 1000).toISOString();
        }
      });
      const active = o.schedules.find(s => s.status === 'serving')
        || o.schedules.find(s => s.status === 'booked')
        || o.schedules.find(s => s.status === 'locked');
      if (active) o.schedule = { ...active };
      else if (!o.schedules.length) o.schedule = null;
      if (o.schedule && o.schedule.staffId) o.schedule.staffTags = staffTagsById(o.schedule.staffId);

      // 订单级时间：合同首签 / 首次上户 / 最后下户（已有值不覆盖）
      if (!o.firstSignAt) {
        const signed = (o.contracts || []).map(c => c.signedAt).filter(Boolean).sort();
        if (signed.length) o.firstSignAt = signed[0];
      }
      const periodMatch = String(o.period || '').match(/(\d{4}-\d{2}-\d{2})\s*~\s*(\d{4}-\d{2}-\d{2})/);
      if (!o.firstServiceTime) {
        const starts = o.schedules.map(s => s.startServiceTime).filter(Boolean).sort();
        if (starts.length) o.firstServiceTime = starts[0];
        else if (['服务中', '服务完成'].includes(o.status)) {
          const start = o.startDate || (periodMatch && periodMatch[1]);
          if (start) o.firstServiceTime = start + ' 08:00';
        }
      }
      if (!o.lastOffTime && o.status === '服务完成') {
        const ends = o.schedules.map(s => s.completeTime).filter(Boolean).sort();
        if (ends.length) o.lastOffTime = ends[ends.length - 1];
        else {
          let end = periodMatch && periodMatch[2];
          if (!end && o.startDate && o.days) {
            const d = new Date(o.startDate + 'T00:00:00');
            if (!isNaN(d.getTime())) {
              d.setDate(d.getDate() + Number(o.days) - 1);
              end = d.toISOString().slice(0, 10);
            }
          }
          if (end) o.lastOffTime = end + ' 18:00';
        }
      }
    });
  };
  // 护理线索佣金：手机号是关联键，熟练度取入册岗位（默认第一岗位）的档案值
  const staffLeadIndex = () => {
    const m = {};
    STAFF.forEach(s => {
      const byJob = {};
      s.jobs.forEach(j => { byJob[j] = (s.profiles[j] || {}).proficiency || ''; });
      m[s.name] = { phone: s.phone, jobs: [...s.jobs], byJob, proficiency: byJob[s.jobs[0]] || '' };
    });
    return m;
  };


  // ==================== 护理人员工资单（半月制期数 · 唯一源） ====================
  // 口径见《核心实体关系与状态联动分析.md》§7.4、§4.2；审核通过后劳务合作进入待分账、员工制不参与分账。
  const SALARIES = [
      { id: 1, code: 'GZ20260930001', staffId: 1, staffName: '刘桂芳', staffPhone: '139****1234', job: '月嫂', employment: '劳务合作', month: '2026年9月', period: '20260928', days: 26, amount: 15600, totalDeductions: 0, actualAmount: 15600, status: 'settled', splitStatus: '已分账', settleTime: '2026-09-30 10:00',
        items: [
          { orderNo: 'DD20260901003', customer: '张**', days: 26, dailyRate: 600, subtotal: 15600 }
        ],
        deductions: { complaint: 0, leave: 0, other: 0 }
      },
      { id: 2, code: 'GZ20260831002', staffId: 1, staffName: '刘桂芳', staffPhone: '139****1234', job: '月嫂', employment: '劳务合作', month: '2026年8月', period: '20260828', days: 26, amount: 15600, totalDeductions: 0, actualAmount: 15600, status: 'settled', splitStatus: '已分账', settleTime: '2026-08-31 10:00',
        items: [
          { orderNo: 'DD20260805002', customer: '赵**', days: 26, dailyRate: 600, subtotal: 15600 }
        ],
        deductions: { complaint: 0, leave: 0, other: 0 }
      },
      { id: 3, code: 'GZ20260930003', staffId: 2, staffName: '陈秀英', staffPhone: '138****5678', job: '月嫂', employment: '员工制', month: '2026年9月', period: '20260928', days: 20, amount: 12000, totalDeductions: 0, actualAmount: 12000, status: 'pending', approvalStage: 0, splitStatus: '不参与分账',
        items: [
          { orderNo: 'DD20260828011', customer: '李四', days: 20, dailyRate: 600, subtotal: 12000 }
        ],
        deductions: { complaint: 0, leave: 0, other: 0 }
      },
      { id: 4, code: 'GZ20260930004', staffId: 2, staffName: '陈秀英', staffPhone: '138****5678', job: '育婴师', employment: '员工制', month: '2026年9月', period: '20260928', days: 10, amount: 4800, totalDeductions: 0, actualAmount: 4800, status: 'pending', approvalStage: 1, splitStatus: '不参与分账',
        items: [
          { orderNo: 'DD20260828011', customer: '李四', days: 10, dailyRate: 480, subtotal: 4800 }
        ],
        deductions: { complaint: 0, leave: 0, other: 0 }
      },
      { id: 5, code: 'GZ20260930005', staffId: 3, staffName: '王春梅', staffPhone: '137****9012', job: '月嫂', employment: '劳务合作', month: '2026年9月', period: '20260928', days: 26, amount: 15600, rewards: { holiday: 400 }, expenses: {}, totalDeductions: 500, actualAmount: 15500, status: 'settled', splitStatus: '已分账', settleTime: '2026-09-30 10:00',
        items: [
          { orderNo: 'DD20260820005', customer: '王五', days: 26, dailyRate: 600, subtotal: 15600 }
        ],
        deductions: { complaint: 500, leave: 0, other: 0 }
      },
      { id: 6, code: 'GZ20260930006', staffId: 4, staffName: '李淑华', staffPhone: '136****3456', job: '育婴师', employment: '劳务合作', month: '2026年9月', period: '20260928', days: 30, amount: 14400, totalDeductions: 0, actualAmount: 14400, status: 'settled', splitStatus: '待分账', settleTime: '2026-09-30 10:00',
        items: [
          { orderNo: 'DD20260912007', customer: '周九', days: 30, dailyRate: 480, subtotal: 14400 }
        ],
        deductions: { complaint: 0, leave: 0, other: 0 }
      },
      { id: 7, code: 'GZ20260930007', staffId: 6, staffName: '孙丽', staffPhone: '134****6789', job: '月嫂', employment: '劳务合作', month: '2026年9月', period: '20260928', days: 26, amount: 15600, totalDeductions: 0, actualAmount: 15600, status: 'settled', splitStatus: '分账失败', settleTime: '2026-09-30 10:00',
        items: [
          { orderNo: 'DD20260818006', customer: '孙二', days: 26, dailyRate: 600, subtotal: 15600 }
        ],
        deductions: { complaint: 0, leave: 0, other: 0 }
      },
      { id: 8, code: 'GZ20260918008', staffId: 4, staffName: '李淑华', staffPhone: '136****3456', job: '育婴师', employment: '劳务合作', month: '2026年9月', period: '20260918', days: 12, amount: 5760, totalDeductions: 0, actualAmount: 5760, status: 'pending', approvalStage: 2, splitStatus: '待分账',
        items: [
          { orderNo: 'DD20260912007', customer: '周九', days: 12, dailyRate: 480, subtotal: 5760 }
        ],
        deductions: { complaint: 0, leave: 0, other: 0 }
      }
    
  ];

  const salaryList = () => clone(SALARIES);
  const salariesOfStaff = (name) => clone(SALARIES).filter(x => x.staffName === name);

  // ==================== 护理人员档案字段字典（列表页与详情页共用一份） ====================
  // 与《护理人员-字段.md》逐条对应；改字段先改清单，再改这里。
  // 母婴护理技能池：月嫂与育婴师共用同一份候选（原扁平技能字典去掉 4 项养老专属技能）
  const MATERNAL_SKILLS = ['产康技能', '母婴护理', '宝宝常见疾病和预防', '乳房护理', '做饭好吃', '餐饮经验', '美容店实操经验', '教师经验', '产后门店实操经验', '中医护理', '护士经验', '二月宝护理', '病患儿护理', '巨大儿护理', '早产', '双胎', '育婴', '按摩', '催乳'];
  // 养老护工技能：按 6 大类分组，录入时分组展示
  const ELDER_SKILL_GROUPS = [
    { label: '生活照料', options: ['个人卫生护理', '饮食护理', '穿衣与修饰护理', '排泄护理', '体位与移动护理'] },
    { label: '监测与基础医疗辅助', options: ['生命体征监测', '服药与喂药协助', '压疮预防与护理', '冷热疗法与局部护理'] },
    { label: '康复与功能训练辅助', options: ['关节活动训练', '体位与平衡训练', '步行与转移训练', '认知与言语训练'] },
    { label: '应急处理与安全防护', options: ['噎食急救', '跌倒处理', '心肺复苏', '烫伤与突发状况处理'] },
    { label: '心理慰藉与沟通', options: ['沟通与陪伴', '情绪观察与安抚'] },
    { label: '环境与感染控制', options: ['环境清洁与消毒', '卫生与防护'] }
  ];
  const STAFF_FIELDS = {
    idTypes: ['身份证', '护照', '港澳台居民来往内地通行证', '军官证', '其他'],
    emergencyRelations: ['配偶', '父母', '子女', '兄弟姐妹', '亲属', '朋友', '同事', '其他'],
    // 是否怕宠物：对齐线上系统的单选枚举（原「接受宠物家庭」开关已废止）
    petFearOptions: ['不怕', '怕猫', '怕狗', '可接受圈养宠物'],
    // 开车经验：客户常问的出行能力（单选）
    drivingOptions: ['无驾照', '有驾照，经验少', '有驾照，没开过', '有驾照，摩托车', '电动自行车'],
    // 劳务合作细分：签约制（押金 2000，离册即退）/ 合作制（每单上户前交 500，下户即退）
    employmentSubOptions: ['签约制', '合作制'],
    depositStatusOptions: ['未交', '已交', '已退'],
    hireChannels: ['自招', '人力公司', '渠道公司', '老客户推荐'],
    statuses: [ { value: '待培训', label: '待培训' }, { value: '培训中', label: '培训中' }, { value: '在册', label: '在册（可派单）' }, { value: '停单', label: '停单（暂停派单）' }, { value: '长期锁档', label: '长期锁档' }, { value: '离职', label: '离职' } ],
    zodiacs: ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'],
    constellations: ['白羊座', '金牛座', '双子座', '巨蟹座', '狮子座', '处女座', '天秤座', '天蝎座', '射手座', '摩羯座', '水瓶座', '双鱼座'],
    educations: ['初中', '高中', '中专', '大专', '本科及以上'],
    maritalStatuses: ['已婚', '未婚', '离异', '丧偶'],
    fertilities: ['未育', '已育'],
    languages: ['普通话', '粤语', '潮汕话', '四川话', '客家话', '英语', '茂名话'],
    // 专业技能：岗位骨架层的多选标签，按岗位各存一份（同一人做月嫂与做育婴师的技能分开记）；候选按岗位给，养老护工按 6 类分组
    skillOptions: {
      '月嫂': [{ label: '母婴护理技能', options: MATERNAL_SKILLS }],
      '育婴师': [{ label: '母婴护理技能', options: MATERNAL_SKILLS }],
      '养老护工': ELDER_SKILL_GROUPS
    },
    // 体检报告：五项固定项目，每项单独记有效期（对齐线上系统的体检报告口径）；月嫂与育婴师五项一致，按岗位各存一份
    examItems: ['乙肝两对半', '丙肝抗体', '梅毒螺旋体抗体', 'HIV抗体', '胸部影像'],
    // 擅长菜系：人级多选（原月嫂扩展「月子餐特长」由它承接）
    cuisineOptions: ['家常菜', '粤菜', '川菜', '湘菜', '江浙菜', '东北菜', '西北菜', '煲汤炖品', '面食点心', '药膳调理', '素食/忌口适配'],
    proficiencies: [ { value: '新手', label: '新手（默认佣金 ¥300）' }, { value: '熟手', label: '熟手（默认佣金 ¥500）' } ],
    jobs: ['月嫂', '育婴师', '养老护工'],
    // 岗位 → 候选证名（配置字典）：人级「资格证书」只记证名、不记编号与有效期，录入时按该人所含岗位取并集做候选
    certOptions: {
      '月嫂': ['母婴护理师证', '育婴员证', '催乳师证', '产康师证', '营养师证', '小儿推拿证', '收纳师证'],
      '育婴师': ['育婴员证', '早期教育指导师证', '辅食营养指导证'],
      '养老护工': ['养老护理员证', '医疗护理员证', '急救员证', '护士执业证']
    },
    // 可接单类型：岗位骨架层多选，候选按岗位给（岗位专属扩展已整体下线，接单条件由本字段承接）
    orderTypeOptions: {
      '月嫂': ['只接26天单', '可接双胎', '可接陪护单', '可接年单', '可接长单(52天以上)', '可接月子中心一对一'],
      '育婴师': ['可接 0-6 月', '可接 6-12 月', '可接 1-3 岁', '可接早产儿', '可接双胞胎', '可接病患儿'],
      '养老护工': ['自理', '半失能', '失能', '认知症']
    }
  };
  const emptyStaffProfile = () => ({ serviceDays: 0, proficiency: '', serviceLevel: '', workYears: '', managerTeacher: '', trainerTeacher: '', employment: '', skills: [], orderTypes: [], photos: [], video: '', resume: '', reviews: [], exams: [], examPhotos: [], examOrg: '', examReportNo: '', certs: [] });

  // 专业技能候选：按岗位取分组（养老护工 6 类分组；月嫂 / 育婴师共用母婴护理技能一组）
  const skillGroupsOf = (job) => STAFF_FIELDS.skillOptions[job] || [];
  // 扁平候选（筛选、计数、校验用）：把该岗位各分组的选项拉平
  const skillCandidatesOf = (job) => skillGroupsOf(job).reduce((a, g) => a.concat(g.options || []), []);

  // 体检 / 资格证书从「人级」迁到「岗位档案级」：每个岗位各存一份（月嫂与育婴师体检五项一致，但仍按岗位分别记有效期与附件）。
  // 老体检项目名对齐新五项（乙肝→乙肝两对半、艾滋→HIV抗体、梅毒→梅毒螺旋体抗体、胸透→胸部影像；白带已废止丢弃，新增丙肝抗体用同批日期回填）。
  // 幂等：已迁移过（profile 里已有 exams/certs）就不重复搬；每次加载都跑一遍，兼容仍存着人级旧数据的浏览器。
  const EXAM_NAME_MAP = { '乙肝': '乙肝两对半', '艾滋': 'HIV抗体', '梅毒': '梅毒螺旋体抗体', '胸透': '胸部影像', '白带': '' };
  const remapExams = (exams) => {
    const out = [];
    (exams || []).forEach(e => {
      const nm = (e.name in EXAM_NAME_MAP) ? EXAM_NAME_MAP[e.name] : e.name;
      if (!nm) return;
      if (!out.find(x => x.name === nm)) out.push({ name: nm, until: e.until || '' });
    });
    return out;
  };
  const migrateStaffHealth = (s) => {
    const jobs = s.jobs || [];
    const hasPersonLevel = (s.exams !== undefined) || (s.certs !== undefined) || (s.examPhotos !== undefined) || (s.examOrg !== undefined) || (s.examReportNo !== undefined);
    if (!jobs.length || !hasPersonLevel) return;
    const remapped = remapExams(s.exams);
    // 新增项（如丙肝抗体）用同批已有日期回填，避免所有人都显示「未登记」
    const refUntil = (remapped.find(e => e.until) || {}).until || '';
    const fullExams = STAFF_FIELDS.examItems.map(n => {
      const hit = remapped.find(e => e.name === n);
      return { name: n, until: hit ? (hit.until || '') : refUntil };
    });
    const personCerts = (s.certs || []).map(c => typeof c === 'string' ? { name: c, photos: [] } : { name: c.name || '', photos: [...(c.photos || [])] });
    const allJobOpts = jobs.reduce((arr, j) => arr.concat(STAFF_FIELDS.certOptions[j] || []), []);
    if (!s.profiles) s.profiles = {};
    jobs.forEach(j => {
      if (!s.profiles[j]) s.profiles[j] = emptyStaffProfile();
      const p = s.profiles[j];
      // 证书按岗位分配：只带该岗位字典里的证；不属于任何岗位字典的（自定义证）整份保留到每个岗位，避免丢证
      const jobOpts = STAFF_FIELDS.certOptions[j] || [];
      const certsForJob = personCerts.filter(c => jobOpts.indexOf(c.name) >= 0 || allJobOpts.indexOf(c.name) < 0);
      if (!p.exams) p.exams = deep(fullExams);
      if (p.examPhotos === undefined) p.examPhotos = [...(s.examPhotos || [])];
      if (p.examOrg === undefined) p.examOrg = s.examOrg || '';
      if (p.examReportNo === undefined) p.examReportNo = s.examReportNo || '';
      if (!p.certs) p.certs = deep(certsForJob);
    });
    delete s.exams; delete s.examPhotos; delete s.examOrg; delete s.examReportNo; delete s.certs;
  };
  // 养老护工技能对齐新字典：老技能（老年康复护理 / 卧床护理 / 术后护理 / 按摩 / 护士经验 / 中医护理）按语义重映射到新的 6 类技能，映射不到的丢弃。
  // 幂等：已在新字典里的技能原样保留；每次加载都跑一遍，兼容仍存着老技能的浏览器。
  const ELDER_SKILL_REMAP = { '老年康复护理': '关节活动训练', '卧床护理': '体位与移动护理', '术后护理': '压疮预防与护理', '按摩': '冷热疗法与局部护理', '护士经验': '生命体征监测', '中医护理': '' };
  const migrateElderSkills = (s) => {
    if (!(s.jobs || []).includes('养老护工')) return;
    const p = (s.profiles || {})['养老护工'];
    if (!p) return;
    const cands = skillCandidatesOf('养老护工');
    const out = [];
    (p.skills || []).forEach(k => {
      const nk = cands.includes(k) ? k : (ELDER_SKILL_REMAP[k] || '');
      if (nk && out.indexOf(nk) < 0) out.push(nk);
    });
    p.skills = out;
  };
  // 推荐人从岗位档案迁回人级：推荐人是「谁介绍这个人进来的」，不随岗位变；岗位档案里残留的 referrerName 上提到人级（人级为空时取第一个岗位的），然后清掉岗位里的副本。
  // 幂等：每次加载都跑一遍，兼容仍存着岗位级 referrerName 的浏览器。
  const migrateReferrerToPerson = (s) => {
    const jobs = s.jobs || [];
    if (!jobs.length) return;
    const profiles = s.profiles || {};
    let personRef = s.referrerName || '';
    jobs.forEach(j => {
      const p = profiles[j];
      if (p && p.referrerName !== undefined) {
        if (!personRef && p.referrerName) personRef = p.referrerName;
        delete p.referrerName;
      }
    });
    if (personRef) s.referrerName = personRef;
  };
  STAFF.forEach(s => { migrateStaffHealth(s); migrateElderSkills(s); migrateReferrerToPerson(s); });
  saveStaffStore();

  // 属相 / 星座：按出生日期推导（字段本身存储、可人工改；这里只提供首次录入时的默认值）
  const zodiacOf = (birth) => {
    const d = new Date(birth);
    if (!birth || isNaN(d.getTime())) return '';
    return STAFF_FIELDS.zodiacs[((d.getFullYear() - 4) % 12 + 12) % 12];
  };
  const SIGN_CUTOFF = [
    ['摩羯座', 1, 19], ['水瓶座', 2, 18], ['双鱼座', 3, 20], ['白羊座', 4, 19],
    ['金牛座', 5, 20], ['双子座', 6, 21], ['巨蟹座', 7, 22], ['狮子座', 8, 22],
    ['处女座', 9, 22], ['天秤座', 10, 23], ['天蝎座', 11, 22], ['射手座', 12, 21]
  ];
  const constellationOf = (birth) => {
    const d = new Date(birth);
    if (!birth || isNaN(d.getTime())) return '';
    const m = d.getMonth() + 1, day = d.getDate();
    for (const [name, em, ed] of SIGN_CUTOFF) {
      if (m === em && day <= ed) return name;
      if (m < em) return name;
    }
    return '摩羯座';
  };

  // ==================== 客户线索（销售侧潜客 · 唯一源） ====================
  // 口径：线索是"还没建档的客户"。转客户 = 写客户档案 + 按「部门 × 业务」矩阵建首个意向订单（§7.6）；
  // 状态四态：跟进中 / 无效确认中 / 确认无效 / 已转客户；确认无效与已转客户为终态，只读不再给操作。
  // 联系方式手机号 / 微信号二选一即可建线索；填了手机号才要求全站唯一（线索之间、与客户档案、与护理人员档案都不重复）。
  const LEAD_SEED = [
    {
      "id": 1,
      "leadNo": "XS20261008001",
      "name": "王雅琴",
      "phone": "150****3311",
      "biz": "月嫂",
      "source": "线上平台 / 小红书",
      "sourceLevel1": "线上平台",
      "sourceLevel2": "小红书",
      "provider": "张市场",
      "providerDept": "市场部",
      "dept": "华东销售部",
      "consultant": "林晓",
      "dueDate": "2026-12-10",
      "expectStart": "2026-12-20",
      "budget": "1.6-2万",
      "status": "跟进中",
      "acquiredAt": "2026-10-08 10:20",
      "createdAt": "2026-10-08 10:20",
      "lastFollowAt": "2026-10-21 10:20",
      "nextFollowAt": "2026-10-26",
      "invalidConfirmAt": "",
      "invalidConfirmedBy": "",
      "lostReason": "",
      "convertedCustomer": "",
      "convertedAt": "",
      "follows": [
        {
          "time": "2026-10-21 10:20",
          "way": "电话",
          "by": "林晓",
          "content": "首通：预产期 12-10，头胎，家里老人搭把手，重点问早产与黄疸护理经验。",
          "next": "2026-10-26"
        }
      ]
    },
    {
      "id": 2,
      "leadNo": "XS20261011002",
      "name": "李梦琪",
      "phone": "151****2204",
      "biz": "月嫂",
      "source": "线上平台 / 抖音",
      "sourceLevel1": "线上平台",
      "sourceLevel2": "抖音",
      "provider": "张市场",
      "providerDept": "市场部",
      "dept": "华南销售部",
      "consultant": "陈昊",
      "dueDate": "2027-01-05",
      "expectStart": "2027-01-15",
      "budget": "1.2-1.5万",
      "status": "无效确认中",
      "acquiredAt": "2026-10-11 09:05",
      "createdAt": "2026-10-11 09:05",
      "lastFollowAt": "2026-10-20 10:00",
      "nextFollowAt": "",
      "invalidConfirmAt": "2026-10-20 10:00",
      "invalidConfirmedBy": "",
      "lostReason": "连续两次未接通，客户称暂无需求",
      "convertedCustomer": "",
      "convertedAt": "",
      "follows": [
        {
          "time": "2026-10-20 10:00",
          "way": "电话",
          "by": "陈昊",
          "content": "两次外呼未接通，短信回复暂无需求，销售申请判无效。",
          "next": ""
        }
      ]
    },
    {
      "id": 3,
      "leadNo": "XS20261012003",
      "name": "周慧",
      "phone": "",
      "wechat": "zhouhui_yy",
      "biz": "育婴师",
      "source": "转介绍 / 转介绍",
      "sourceLevel1": "转介绍",
      "sourceLevel2": "转介绍",
      "provider": "李渠道",
      "providerDept": "渠道部",
      "dept": "华东销售部",
      "consultant": "孙倩",
      "dueDate": "",
      "expectStart": "2026-11-01",
      "budget": "9千-1.2万",
      "status": "跟进中",
      "acquiredAt": "2026-10-12 16:40",
      "createdAt": "2026-10-12 16:40",
      "lastFollowAt": "2026-10-22 15:40",
      "nextFollowAt": "2026-10-28",
      "invalidConfirmAt": "",
      "invalidConfirmedBy": "",
      "lostReason": "",
      "convertedCustomer": "",
      "convertedAt": "",
      "follows": [
        {
          "time": "2026-10-22 15:40",
          "way": "微信",
          "by": "孙倩",
          "content": "发了两位育婴师简历与报价区间，客户倾向有早教背景的，约周末到店面谈。",
          "next": "2026-10-28"
        }
      ]
    },
    {
      "id": 4,
      "leadNo": "XS20260928004",
      "name": "陈思宇",
      "phone": "155****6021",
      "biz": "月嫂",
      "source": "线上平台 / 妈妈群",
      "sourceLevel1": "线上平台",
      "sourceLevel2": "妈妈群",
      "provider": "张市场",
      "providerDept": "市场部",
      "dept": "华东销售部",
      "consultant": "林晓",
      "dueDate": "2026-11-28",
      "expectStart": "2026-12-05",
      "budget": "2-2.5万",
      "status": "跟进中",
      "acquiredAt": "2026-09-28 11:10",
      "createdAt": "2026-09-28 11:10",
      "lastFollowAt": "2026-10-14 15:30",
      "nextFollowAt": "2026-10-18",
      "invalidConfirmAt": "",
      "invalidConfirmedBy": "",
      "lostReason": "",
      "convertedCustomer": "",
      "convertedAt": "",
      "wecomExternalId": "wmQyCeDgAA1a2b3c4d5e6f",
      "wecomBindAt": "2026-10-15 10:00",
      "follows": [
        {
          "time": "2026-09-29 10:00",
          "way": "电话",
          "by": "林晓",
          "content": "首通：预产期 11-28，要金牌月嫂，先看合同再付定金。",
          "next": "2026-10-12"
        },
        {
          "time": "2026-10-14 15:30",
          "way": "线上面试",
          "by": "林晓",
          "content": "安排了刘桂芳面试，客户满意，等家人商量预算。",
          "next": "2026-10-18"
        }
      ]
    },
    {
      "id": 5,
      "leadNo": "XS20261009005",
      "name": "赵敏",
      "phone": "156****4477",
      "biz": "养老",
      "source": "线下到店 / 门店自然到访",
      "sourceLevel1": "线下到店",
      "sourceLevel2": "门店自然到访",
      "provider": "王门店",
      "providerDept": "门店部",
      "dept": "华南销售部",
      "consultant": "黄敏",
      "dueDate": "",
      "elderlyAge": "78",
      "selfCare": "半自理",
      "expectStart": "2026-10-25",
      "budget": "6-7千/月",
      "status": "跟进中",
      "acquiredAt": "2026-10-09 14:20",
      "createdAt": "2026-10-09 14:20",
      "lastFollowAt": "2026-10-13 17:00",
      "nextFollowAt": "2026-10-16",
      "invalidConfirmAt": "",
      "invalidConfirmedBy": "",
      "lostReason": "",
      "convertedCustomer": "",
      "convertedAt": "",
      "follows": [
        {
          "time": "2026-10-13 17:00",
          "way": "上门拜访",
          "by": "黄敏",
          "content": "看了老人居住情况，半失能、需夜间陪护，要本地有养老护理员证的。",
          "next": "2026-10-16"
        }
      ]
    },
    {
      "id": 6,
      "leadNo": "XS20261010006",
      "name": "孙雅",
      "phone": "157****9082",
      "biz": "育婴师",
      "source": "渠道合作 / 渠道合作",
      "sourceLevel1": "渠道合作",
      "sourceLevel2": "渠道合作",
      "provider": "李渠道",
      "providerDept": "渠道部",
      "dept": "华东销售部",
      "consultant": "孙倩",
      "dueDate": "",
      "expectStart": "2026-11-10",
      "budget": "1-1.3万",
      "status": "跟进中",
      "acquiredAt": "2026-10-10 10:00",
      "createdAt": "2026-10-10 10:00",
      "lastFollowAt": "2026-10-15 09:40",
      "nextFollowAt": "2026-10-20",
      "invalidConfirmAt": "",
      "invalidConfirmedBy": "",
      "lostReason": "",
      "convertedCustomer": "",
      "convertedAt": "",
      "follows": [
        {
          "time": "2026-10-15 09:40",
          "way": "微信",
          "by": "孙倩",
          "content": "发了三份简历，客户挑了李淑华，约周末到店签。",
          "next": "2026-10-20"
        }
      ]
    },
    {
      "id": 7,
      "leadNo": "XS20261013007",
      "name": "吴倩倩",
      "phone": "158****3345",
      "biz": "月嫂",
      "source": "电话外呼 / 电话外呼",
      "sourceLevel1": "电话外呼",
      "sourceLevel2": "电话外呼",
      "provider": "赵客服",
      "providerDept": "客服部",
      "dept": "华南销售部",
      "consultant": "陈昊",
      "dueDate": "2026-12-20",
      "expectStart": "2026-12-28",
      "budget": "待定",
      "status": "跟进中",
      "acquiredAt": "2026-10-13 15:30",
      "createdAt": "2026-10-13 15:30",
      "lastFollowAt": "2026-10-16 11:00",
      "nextFollowAt": "2026-10-24",
      "invalidConfirmAt": "",
      "invalidConfirmedBy": "",
      "lostReason": "",
      "convertedCustomer": "",
      "convertedAt": "",
      "follows": [
        {
          "time": "2026-10-16 11:00",
          "way": "电话",
          "by": "陈昊",
          "content": "客户在对比两家，主要问节日加收怎么算，已发价目表。",
          "next": "2026-10-24"
        }
      ]
    },
    {
      "id": 8,
      "leadNo": "XS20260820008",
      "name": "郑一",
      "phone": "130****3333",
      "biz": "育婴师",
      "source": "线上平台 / 小红书",
      "sourceLevel1": "线上平台",
      "sourceLevel2": "小红书",
      "provider": "张市场",
      "providerDept": "市场部",
      "dept": "华东销售部",
      "consultant": "林晓",
      "dueDate": "",
      "expectStart": "2026-10-10",
      "budget": "1.4-1.5万",
      "status": "已转客户",
      "acquiredAt": "2026-08-20 14:00",
      "createdAt": "2026-08-20 14:00",
      "lastFollowAt": "2026-09-16 09:00",
      "nextFollowAt": "",
      "invalidConfirmAt": "",
      "invalidConfirmedBy": "",
      "lostReason": "",
      "convertedCustomer": "郑一",
      "convertedAt": "2026-09-16 09:00",
      "follows": [
        {
          "time": "2026-09-05 11:20",
          "way": "到店",
          "by": "林晓",
          "content": "到店面谈，确认 30 天育婴师服务，走 Y4 级别。",
          "next": "2026-09-16"
        },
        {
          "time": "2026-09-16 09:00",
          "way": "其他",
          "by": "林晓",
          "content": "线索转客户，已建档并创建意向订单 DD20260916001（签约主体：上海XX家政有限公司）。",
          "next": ""
        }
      ]
    },
    {
      "id": 9,
      "leadNo": "XS20260812009",
      "name": "陈五",
      "phone": "134****8899",
      "biz": "月嫂",
      "source": "转介绍 / 转介绍",
      "sourceLevel1": "转介绍",
      "sourceLevel2": "转介绍",
      "provider": "李渠道",
      "providerDept": "渠道部",
      "dept": "华南销售部",
      "consultant": "黄敏",
      "dueDate": "2026-10-02",
      "expectStart": "2026-10-08",
      "budget": "1.5-1.6万",
      "status": "已转客户",
      "acquiredAt": "2026-08-12 10:30",
      "createdAt": "2026-08-12 10:30",
      "lastFollowAt": "2026-09-05 14:00",
      "nextFollowAt": "",
      "invalidConfirmAt": "",
      "invalidConfirmedBy": "",
      "lostReason": "",
      "convertedCustomer": "陈五",
      "convertedAt": "2026-09-05 14:00",
      "follows": [
        {
          "time": "2026-09-05 14:00",
          "way": "其他",
          "by": "黄敏",
          "content": "线索转客户，已建档并创建意向订单 DD20260908003（签约主体：广州YY家政服务有限公司）。",
          "next": ""
        }
      ]
    },
    {
      "id": 10,
      "leadNo": "XS20260925010",
      "name": "何雨薇",
      "phone": "159****1120",
      "biz": "月嫂",
      "source": "线上平台 / 抖音",
      "sourceLevel1": "线上平台",
      "sourceLevel2": "抖音",
      "provider": "张市场",
      "providerDept": "市场部",
      "dept": "华东销售部",
      "consultant": "林晓",
      "dueDate": "2026-12-01",
      "expectStart": "2026-12-08",
      "budget": "1.2万以内",
      "status": "确认无效",
      "acquiredAt": "2026-09-25 20:10",
      "createdAt": "2026-09-25 20:10",
      "lastFollowAt": "2026-10-18 15:30",
      "nextFollowAt": "",
      "invalidConfirmAt": "2026-10-18 09:00",
      "invalidConfirmedBy": "张市场",
      "invalidConfirmedAt": "2026-10-18 15:30",
      "lostReason": "客户已在别家下单，价格低 3000",
      "convertedCustomer": "",
      "convertedAt": "",
      "follows": [
        {
          "time": "2026-10-12 16:00",
          "way": "微信",
          "by": "林晓",
          "content": "客户回已在别家下单，价格低 3000，暂不再跟进。",
          "next": ""
        },
        {
          "time": "2026-10-18 09:00",
          "way": "其他",
          "by": "林晓",
          "content": "销售发起无效确认，等待线索提供者张市场确认。",
          "next": ""
        },
        {
          "time": "2026-10-18 15:30",
          "way": "其他",
          "by": "张市场",
          "content": "线索提供者确认无效，线索进入终态。",
          "next": ""
        }
      ]
    }
  ];

  const LEAD_FIELDS = {
    statuses: ['跟进中', '无效确认中', '确认无效', '已转客户'],
    sourceLevel1: ['线上平台', '线下到店', '转介绍', '渠道合作', '电话外呼', '其他'],
    sourceLevel2Map: {
      '线上平台': ['小红书', '抖音', '妈妈群', '其他'],
      '线下到店': ['门店自然到访'],
      '转介绍': ['转介绍'],
      '渠道合作': ['渠道合作'],
      '电话外呼': ['电话外呼'],
      '其他': ['其他']
    },
    providers: ['张市场', '李渠道', '王门店', '赵客服', '其他'],
    providerDepts: ['市场部', '渠道部', '门店部', '客服部', '其他'],
    bizTypes: ['月嫂', '育婴师', '养老'],
    selfCareOptions: ['自理', '半自理', '不能自理'],
    followWays: ['电话', '微信', '到店', '线上面试', '上门拜访', '其他'],
    partyRels: ['本人', '配偶', '父母', '子女', '亲属', '其他']
  };

  // ⚠️ 改 LEAD_SEED 时同步换 LEAD_SEED_VER，否则已存过档的浏览器会继续读旧数据
  const LEAD_SEED_VER = '2026-10-23a';
  const leadStore = (typeof SharedStore !== 'undefined') ? SharedStore : null;
  const storedLeads = leadStore ? leadStore.loadStore('ymLeads', null) : null;
  const LEADS = (storedLeads && storedLeads.ver === LEAD_SEED_VER && Array.isArray(storedLeads.list)) ? storedLeads.list : deep(LEAD_SEED);
  if (leadStore) leadStore.saveStore('ymLeads', { ver: LEAD_SEED_VER, list: LEADS });
  const saveLeadStore = () => { if (leadStore) leadStore.saveStore('ymLeads', { ver: LEAD_SEED_VER, list: LEADS }); };
  const upsertLead = (obj) => {
    const i = LEADS.findIndex(l => l.id === obj.id);
    if (i > -1) LEADS[i] = deep(obj); else LEADS.push(deep(obj));
    saveLeadStore();
    return deep(obj);
  };
  const nextLeadId = () => LEADS.reduce((m, l) => Math.max(m, l.id || 0), 0) + 1;
  const nextLeadNo = () => {
    const d = new Date();
    const prefix = 'XS' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
    return prefix + String(LEADS.filter(l => (l.leadNo || '').startsWith(prefix)).length + 1).padStart(3, '0');
  };
  const autoExpireInvalidConfirm = () => {
    const now = new Date();
    let changed = false;
    LEADS.forEach(l => {
      if (l.status === '无效确认中' && l.invalidConfirmAt) {
        const t = new Date(l.invalidConfirmAt.replace(/-/g, '/'));
        if (!isNaN(t.getTime()) && (now - t) > 24 * 60 * 60 * 1000) {
          l.status = '确认无效';
          l.follows = (l.follows || []).concat([{ time: now.toLocaleString(), way: '其他', by: '系统', content: '线索提供者 24 小时未确认，自动流转为确认无效', next: '' }]);
          changed = true;
        }
      }
    });
    if (changed) saveLeadStore();
  };
  const leadList = () => {
    autoExpireInvalidConfirm();
    return clone(LEADS);
  };

  // ==================== 组织架构（部门 × 销售顾问 · 唯一源） ====================
  // entity-config.html 的「组织架构」是编辑入口，其它页面只读这里；改组织架构后写回同一份 localStorage。
  const BIZ_TYPES = ['月嫂', '育婴师', '养老'];
  const CUSTOMER_STAGES = ['成交(已签约)', '黄单', '信任基础', '匹配', '促单', '对比&考虑', '放弃&转交', '无效客户'];
  // 原型没有登录态，用一个固定销售作为「当前创建者」；接账号后替换为登录人
  const CURRENT_USER = { name: '林晓', dept: '华东销售部' };
  const ORG_DEFAULT = [
    {
      id: 'hq', name: '氧阁', isSales: false, members: [], children: [
        { id: 'd-east', name: '华东销售部', isSales: true, members: ['林晓', '王强', '孙倩'], children: [] },
        { id: 'd-south', name: '华南销售部', isSales: true, members: ['陈敏', '陈昊', '黄敏'], children: [] },
        { id: 'd-north', name: '华北销售部', isSales: true, members: [], children: [] },
        { id: 'd-fin', name: '财务部', isSales: false, members: [], children: [] },
        { id: 'd-ops', name: '运营部', isSales: false, members: [], children: [] }
      ]
    }
  ];
  const orgStore = (typeof SharedStore !== 'undefined') ? SharedStore : null;
  let ORG_TREE = orgStore ? orgStore.loadStore('ymOrgTree', ORG_DEFAULT) : deep(ORG_DEFAULT);
  const orgTree = () => clone(ORG_TREE);
  const saveOrgTree = (tree) => {
    ORG_TREE = clone(tree);
    if (orgStore) orgStore.saveStore('ymOrgTree', ORG_TREE);
  };
  const flattenDepts = (list) => {
    const out = [];
    (list || []).forEach(n => {
      out.push(n);
      flattenDepts(n.children || []).forEach(c => out.push(c));
    });
    return out;
  };
  const findDeptByName = (list, name) => {
    for (const n of list || []) {
      if (n.name === name) return n;
      const f = findDeptByName(n.children || [], name);
      if (f) return f;
    }
    return null;
  };
  const salesDepts = () => flattenDepts(ORG_TREE).filter(n => n.isSales).map(n => n.name);
  const consultantsOf = (deptName) => {
    const n = findDeptByName(ORG_TREE, deptName);
    return n ? [...(n.members || [])] : [];
  };
  const allConsultants = () => [...new Set(salesDepts().flatMap(d => consultantsOf(d)))];

  // 签约主体矩阵（与主体配置页同一份 localStorage）
  const MATRIX_DEFAULT = {
    '华东销售部|月嫂': '上海XX家政有限公司',
    '华东销售部|育婴师': '上海XX家政有限公司',
    '华东销售部|养老': '上海XX照护有限公司',
    '华南销售部|月嫂': '广州YY家政服务有限公司',
    '华南销售部|育婴师': '深圳ZZ家政服务有限公司',
    '华南销售部|养老': ''
  };
  const matrixStore = (typeof SharedStore !== 'undefined') ? SharedStore : null;
  const ENTITY_MATRIX = matrixStore ? matrixStore.loadStore('ymEntityMatrix', MATRIX_DEFAULT) : MATRIX_DEFAULT;
  const matchEntity = (dept, biz) => (dept && biz ? (ENTITY_MATRIX[dept + '|' + biz] || '') : '');

  // 转化写出来的客户与订单按"增量"存（不覆盖种子）：改了 CUSTOMERS / ORDERS 种子照样能立刻看到，
  // 转化出来的客户刷新后也还在。控制台执行 SharedData.resetCrmDemo() 可清空这批演示增量。
  const CRM_ADDED_VER = '2026-10-20d';
  const addedStore = (typeof SharedStore !== 'undefined') ? SharedStore : null;
  let crmAdded = addedStore ? addedStore.loadStore('ymCrmAdded', null) : null;
  if (!crmAdded || crmAdded.ver !== CRM_ADDED_VER || !Array.isArray(crmAdded.customers)) {
    crmAdded = { ver: CRM_ADDED_VER, customers: [], orders: [] };
  }
  crmAdded.customers.forEach(c => {
    const i = CUSTOMERS.findIndex(x => x.id === c.id);
    if (i > -1) CUSTOMERS[i] = deep(c); else CUSTOMERS.push(deep(c));
  });
  crmAdded.orders.forEach(o => {
    const i = ORDERS.findIndex(x => x.id === o.id);
    if (i > -1) ORDERS[i] = deep(o); else ORDERS.push(deep(o));
  });
  normalizeOrderSchedules();
  const saveCrmAdded = () => { if (addedStore) addedStore.saveStore('ymCrmAdded', crmAdded); };
  const resetCrmDemo = () => { crmAdded.customers = []; crmAdded.orders = []; saveCrmAdded(); };

  const nextCustomerId = () => CUSTOMERS.reduce((m, c) => Math.max(m, c.id || 0), 0) + 1;
  const nextCustomerCode = () => {
    const max = CUSTOMERS.reduce((m, c) => {
      const n = parseInt(String(c.code || '').replace(/\D/g, ''), 10);
      return isNaN(n) ? m : Math.max(m, n);
    }, 0);
    return 'KH-' + String(max + 1).padStart(5, '0');
  };
  const upsertCustomer = (obj) => {
    const i = CUSTOMERS.findIndex(c => c.id === obj.id);
    if (i > -1) CUSTOMERS[i] = deep(obj); else CUSTOMERS.push(deep(obj));
    const j = crmAdded.customers.findIndex(c => c.id === obj.id);
    if (j > -1) crmAdded.customers[j] = deep(obj); else crmAdded.customers.push(deep(obj));
    saveCrmAdded();
    return deep(obj);
  };
  const upsertOrder = (obj) => {
    const i = ORDERS.findIndex(o => o.id === obj.id);
    if (i > -1) ORDERS[i] = deep(obj); else ORDERS.push(deep(obj));
    const j = crmAdded.orders.findIndex(o => o.id === obj.id);
    if (j > -1) crmAdded.orders[j] = deep(obj); else crmAdded.orders.push(deep(obj));
    saveCrmAdded();
    return deep(obj);
  };
  // 合同页「补全订单信息」保存后回写共享订单与客户档案
  const syncContractToShared = (orderNo, patch) => {
    const o = ORDERS.find(x => x.orderNo === orderNo);
    if (!o) return { ok: false, msg: '订单不存在' };
    const oldName = o.customer;
    const newName = patch.customer || oldName;
    const newPhone = patch.customerPhone || o.customerPhone;
    const c = CUSTOMERS.find(x => x.name === oldName);
    if (c) {
      if (newName !== oldName) {
        c.name = newName;
        ORDERS.filter(x => x.customer === oldName).forEach(x => { x.customer = newName; });
      }
      c.phone = newPhone;
      ['idType', 'idNumber', 'partyRel', 'homeAddr', 'emergName', 'emergRel', 'emergPhone'].forEach(k => {
        if (patch[k] !== undefined) c[k] = patch[k];
      });
      upsertCustomer(c);
      ORDERS.filter(x => x.customer === newName).forEach(x => { x.customerPhone = newPhone; });
    }
    o.customer = newName;
    o.customerPhone = newPhone;
    const customerOnly = ['idType', 'idNumber', 'partyRel', 'homeAddr', 'emergName', 'emergRel', 'emergPhone', 'customer', 'customerPhone'];
    const orderPatch = { ...patch };
    customerOnly.forEach(k => { delete orderPatch[k]; });
    if (orderPatch.serviceDays !== undefined && orderPatch.days === undefined) orderPatch.days = orderPatch.serviceDays;
    delete orderPatch.serviceDays;
    Object.keys(orderPatch).forEach(k => { if (orderPatch[k] !== undefined) o[k] = orderPatch[k]; });
    upsertOrder(o);
    return { ok: true };
  };
  const nextStaffCode = () => {
    const max = STAFF.reduce((m, s) => {
      const n = parseInt(String(s.code || '').replace(/\D/g, ''), 10);
      return isNaN(n) ? m : Math.max(m, n);
    }, 0);
    return 'ACC-' + String(max + 1).padStart(5, '0');
  };
  const nextOrderId = () => ORDERS.reduce((m, o) => Math.max(m, o.id || 0), 0) + 1;
  const nextOrderNo = () => {
    const d = new Date();
    const prefix = 'DD' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
    return prefix + String(ORDERS.filter(o => (o.orderNo || '').startsWith(prefix)).length + 1).padStart(3, '0');
  };
  // 全站手机号查重：客户档案 + 护理人员档案 + 未流失线索
  const phoneTaken = (phone, except) => {
    if (!phone) return '';
    if (CUSTOMERS.some(c => c.phone === phone && (!except || c.name !== except))) return '客户档案';
    if (STAFF.some(s => s.phone === phone && s.status !== '离职')) return '护理人员档案';
    if (LEADS.some(l => l.phone === phone && !['确认无效','已转客户'].includes(l.status) && l.name !== except)) return '跟进中的线索';
    return '';
  };

  // ==================== SCRM 关联（企微外部联系ID · 模拟） ====================
  // 口径：external_userid 由企微服务端生成，界面只读，靠「从 SCRM 匹配」按手机号/微信号回填；同一 ID 全站唯一。
  const SCRM_EXTERNAL = {
    '155****6021': 'wmQyCeDgAA1a2b3c4d5e6f',
    '150****3311': 'wmQyCeDgAA7g8h9i0j1k2l',
    '138****5678': 'wmQyCeDgAA3m4n5o6p7q8r',
    'zhouhui_yy': 'wmQyCeDgAA9s0t1u2v3w4x'
  };
  const matchScrmExternal = (phone, wechat) => SCRM_EXTERNAL[phone] || SCRM_EXTERNAL[wechat] || '';
  const wecomIdTaken = (id, except) => {
    if (!id) return '';
    if (CUSTOMERS.some(c => c.wecomExternalId === id && (!except || c.name !== except))) return '客户档案';
    if (LEADS.some(l => l.wecomExternalId === id && !['确认无效','已转客户'].includes(l.status) && l.name !== except)) return '跟进中的线索';
    return '';
  };

  // 线索转客户：建客户档案 + 按矩阵建首个意向订单（§7.6 新增客户必选业务类型、自动绑主体）
  const convertLeadToCustomer = (leadId, form) => {
    const lead = LEADS.find(l => l.id === leadId);
    if (!lead) return { ok: false, msg: '线索不存在' };
    const dept = form.dept || lead.dept;
    const biz = form.biz || lead.biz;
    if (!dept || !biz) return { ok: false, msg: '请先选业务类型与所属部门' };
    const entity = matchEntity(dept, biz);
    if (!entity) return { ok: false, msg: '该部门×业务未配置签约主体，不能建档' };
    const dup = phoneTaken(form.phone || lead.phone, lead.name);
    if (dup) return { ok: false, msg: '该手机号已存在于' + dup + '，请先核对再转化' };
    const nowText = new Date().toLocaleString();
    const consultantName = form.consultant || lead.consultant;
    const customer = {
      id: nextCustomerId(), code: nextCustomerCode(), name: form.name || lead.name, phone: form.phone || lead.phone || '', wechat: form.wechat || lead.wechat || '', dept: dept,
      consultant: consultantName, createdAt: nowText,
      source: (lead.sourceLevel1 && lead.sourceLevel2) ? (lead.sourceLevel1 + ' / ' + lead.sourceLevel2) : (lead.source || ''),
      sourceLevel1: lead.sourceLevel1 || '', sourceLevel2: lead.sourceLevel2 || '', referrer: lead.referrer || '', stage: '信任基础',
      acquiredAt: lead.acquiredAt || '',
      leadId: lead.id, leadNo: lead.leadNo || '', wecomExternalId: lead.wecomExternalId || '', wecomBindAt: lead.wecomBindAt || '',
      idType: '身份证', idNumber: form.idNumber || '', idUntil: '',
      partyRel: form.partyRel || '', homeAddr: form.homeAddr || '',
      emergName: form.emergName || '', emergRel: form.emergRel || '', emergPhone: form.emergPhone || '', remark: lead.remark || '',
      authPhone: '', openid: '', unionid: '',
      follows: deep(lead.follows || []).concat([{ time: nowText, way: '其他', by: consultantName, content: '线索转客户建档，已同步线索阶段 ' + (lead.follows || []).length + ' 条跟进记录。', next: '' }])
    };
    const order = {
      id: nextOrderId(), orderNo: nextOrderNo(), customerId: customer.id, customer: customer.name, customerPhone: customer.phone,
      entity: entity, biz: biz, pkg: biz + '服务 · 待定级', days: 0, pkgAmount: 0, discount: 100, holidayAmount: 0, amount: 0, paid: 0,
      status: '意向订单', createdAt: nowText, period: '', contractNo: '', receiptNo: '', settleNo: '待生成',
      addrSame: '是', address: customer.homeAddr, dueDate: lead.dueDate || '', twinType: '', twinOrder: '', twinA: '', twinB: '',
      babyName: '', babyBirth: '', babyGender: '', startDate: '', caregiver: '', caregiverIdNo: '', suppContent: '',
      stayHome: '', servicePeriod: '', servicePlace: '', remark: '',
      nightSleep: '', careFocus: [], specialNeeds: [],
      elderlyName: '', elderlyGender: '', elderlyAge: lead.elderlyAge || '', healthStatus: lead.selfCare || '',
      nursingNeeds: [], chronicDisease: [], familySupport: '', changes: [],
      cancelReason: '', cancelledBy: '', cancelledAt: '',
      payments: [], refunds: [], contracts: [], schedule: null
    };
    CUSTOMERS.push(deep(customer));
    ORDERS.push(deep(order));
    crmAdded.customers.push(deep(customer));
    crmAdded.orders.push(deep(order));
    saveCrmAdded();
    lead.status = '已转客户';
    lead.convertedCustomer = customer.name;
    lead.convertedAt = nowText;
    lead.customerId = customer.id;
    lead.customerCode = customer.code;
    lead.lastFollowAt = nowText;
    lead.nextFollowAt = '';
    lead.follows = (lead.follows || []).concat([{ time: nowText, way: '其他', by: customer.consultant, content: '线索转客户，已建档并创建意向订单 ' + order.orderNo + '（签约主体：' + entity + '）', next: '' }]);
    saveLeadStore();
    return { ok: true, customer: deep(customer), order: deep(order) };
  };

  // ==================== 服务合同（唯一源） ====================
  // 完整合同记录：签署方、签署记录、状态与取消留痕。订单/客户页只读派生摘要；
  // 关联收款不在此重复存，合同详情按 orderNo 取共享订单的 payments/refunds。
  const CONTRACTS_SEED = [
    {
      "id": 1,
      "code": "HT20260901003",
      "orderNo": "DD20260901003",
      "orderStatus": "服务中",
      "biz": "月嫂",
      "amount": 15600,
      "customerPhone": "138****5678",
      "createdAt": "2026-09-01 10:00",
      "creator": "销售-王**",
      "signers": [
        {
          "name": "张三",
          "type": "客户",
          "read": true
        },
        {
          "name": "上海XX家政有限公司",
          "type": "主体",
          "read": true
        },
        {
          "name": "刘桂芳",
          "type": "护理人员",
          "read": true
        }
      ],
      "tpl": "月嫂服务三方合同",
      "status": "完成",
      "signedAt": "2026-09-01 10:30",
      "evidenceNo": "EV20260901003",
      "signRecords": [
        {
          "action": "合同生成",
          "time": "2026-09-01 10:00",
          "operator": "系统",
          "note": "按签约主体自动匹配模板"
        },
        {
          "action": "客户已读",
          "time": "2026-09-01 10:10",
          "operator": "张三",
          "note": "客户已查看合同"
        },
        {
          "action": "客户签署",
          "time": "2026-09-01 10:25",
          "operator": "张三",
          "note": "实名认证 + 电子签署"
        },
        {
          "action": "公司盖章",
          "time": "2026-09-01 10:28",
          "operator": "系统",
          "note": "调用上海XX家政授权公章自动落印"
        },
        {
          "action": "护理人员签署",
          "time": "2026-09-01 10:29",
          "operator": "刘桂芳",
          "note": "电子签署"
        },
        {
          "action": "合同完成",
          "time": "2026-09-01 10:30",
          "operator": "E签宝",
          "note": "签署完成回调"
        }
      ]
    },
    {
      "id": 2,
      "code": "HT20260828011",
      "orderNo": "DD20260828011",
      "orderStatus": "服务完成",
      "biz": "月嫂",
      "amount": 26538,
      "customerPhone": "139****1234",
      "createdAt": "2026-08-28 13:00",
      "creator": "销售-李**",
      "signers": [
        {
          "name": "李四",
          "type": "客户",
          "read": true
        },
        {
          "name": "广州YY家政服务有限公司",
          "type": "主体",
          "read": true
        },
        {
          "name": "陈秀英",
          "type": "护理人员",
          "read": true
        }
      ],
      "tpl": "月嫂服务三方合同",
      "status": "完成",
      "signedAt": "2026-08-28 14:20",
      "evidenceNo": "EV20260828011",
      "signRecords": [
        {
          "action": "合同生成",
          "time": "2026-08-28 13:00",
          "operator": "系统",
          "note": "按签约主体自动匹配模板"
        },
        {
          "action": "客户已读",
          "time": "2026-08-28 13:30",
          "operator": "李四",
          "note": "客户已查看合同全文"
        },
        {
          "action": "客户签署",
          "time": "2026-08-28 14:10",
          "operator": "李四",
          "note": "实名认证 + 电子签署"
        },
        {
          "action": "公司盖章",
          "time": "2026-08-28 14:18",
          "operator": "系统",
          "note": "调用广州YY授权公章自动落印"
        },
        {
          "action": "护理人员签署",
          "time": "2026-08-28 14:19",
          "operator": "陈秀英",
          "note": "护理人员完成电子签署"
        },
        {
          "action": "合同完成",
          "time": "2026-08-28 14:20",
          "operator": "E签宝",
          "note": "签署完成回调"
        }
      ]
    },
    {
      "id": 12,
      "code": "HT20260826012",
      "orderNo": "DD20260828011",
      "biz": "月嫂",
      "amount": 27600,
      "customerPhone": "139****1234",
      "createdAt": "2026-08-26 09:00",
      "creator": "销售-赵**",
      "signers": [
        {
          "name": "李四",
          "type": "客户",
          "read": true
        },
        {
          "name": "广州YY家政服务有限公司",
          "type": "主体",
          "read": true
        },
        {
          "name": "陈秀英",
          "type": "护理人员",
          "read": true
        }
      ],
      "tpl": "月嫂服务三方合同",
      "status": "取消",
      "voidReason": "月嫂级别签错（Y4 误选，实际为 S5），金额随之错误",
      "signedAt": "2026-08-26 10:05",
      "evidenceNo": "EV20260826012",
      "signRecords": [
        {
          "action": "合同生成",
          "time": "2026-08-26 09:00",
          "operator": "系统",
          "note": "按签约主体自动匹配模板"
        },
        {
          "action": "客户签署",
          "time": "2026-08-26 10:00",
          "operator": "李四",
          "note": "实名认证 + 电子签署"
        },
        {
          "action": "公司盖章",
          "time": "2026-08-26 10:03",
          "operator": "系统",
          "note": "调用广州YY授权公章自动落印"
        },
        {
          "action": "合同完成",
          "time": "2026-08-26 10:05",
          "operator": "E签宝",
          "note": "签署完成回调"
        },
        {
          "action": "合同取消",
          "time": "2026-08-27 11:20",
          "operator": "销售-王**",
          "note": "取消原因：月嫂级别签错（Y4 误选，实际为 S5），金额随之错误；已于 DD20260828011 重新发起第 2 次签约"
        }
      ]
    },
    {
      "id": 3,
      "code": "HT20260908004",
      "orderNo": "DD20260908003",
      "orderStatus": "意向订单",
      "biz": "月嫂",
      "amount": 16800,
      "customerPhone": "134****8899",
      "createdAt": "2026-09-08 16:00",
      "creator": "销售-王**",
      "signers": [
        {
          "name": "陈五",
          "type": "客户",
          "read": true
        },
        {
          "name": "广州YY家政服务有限公司",
          "type": "主体",
          "read": false
        }
      ],
      "tpl": "月嫂服务三方合同",
      "status": "签署中",
      "signedAt": "",
      "evidenceNo": "",
      "signRecords": [
        {
          "action": "合同生成",
          "time": "2026-09-08 16:00",
          "operator": "系统",
          "note": "待客户签署"
        },
        {
          "action": "客户已读",
          "time": "2026-09-08 16:30",
          "operator": "陈五",
          "note": "客户已查看合同"
        }
      ]
    },
    {
      "id": 4,
      "code": "HT20260810004",
      "orderNo": "DD20260810004",
      "orderStatus": "服务中",
      "biz": "养老",
      "amount": 9810,
      "customerPhone": "135****7777",
      "createdAt": "2026-08-10 10:00",
      "creator": "销售-李**",
      "signers": [
        {
          "name": "刘七",
          "type": "客户",
          "read": true
        },
        {
          "name": "上海XX照护有限公司",
          "type": "主体",
          "read": true
        },
        {
          "name": "赵玉兰",
          "type": "护理人员",
          "read": true
        }
      ],
      "tpl": "养老服务三方合同",
      "status": "完成",
      "signedAt": "2026-08-10 11:00",
      "evidenceNo": "EV20260810004",
      "signRecords": [
        {
          "action": "合同生成",
          "time": "2026-08-10 10:00",
          "operator": "系统",
          "note": "按签约主体自动匹配模板"
        },
        {
          "action": "客户已读",
          "time": "2026-08-10 10:10",
          "operator": "刘七",
          "note": "客户已查看合同全文"
        },
        {
          "action": "客户签署",
          "time": "2026-08-10 10:50",
          "operator": "刘七",
          "note": "实名认证 + 电子签署"
        },
        {
          "action": "公司盖章",
          "time": "2026-08-10 10:58",
          "operator": "系统",
          "note": "调用上海XX照护授权公章自动落印"
        },
        {
          "action": "护理人员签署",
          "time": "2026-08-10 10:59",
          "operator": "赵玉兰",
          "note": "护理人员完成电子签署"
        },
        {
          "action": "合同完成",
          "time": "2026-08-10 11:00",
          "operator": "E签宝",
          "note": "签署完成回调"
        }
      ]
    },
    {
      "id": 5,
      "code": "HT20260912007",
      "orderNo": "DD20260912007",
      "orderStatus": "意向订单",
      "biz": "育婴师",
      "amount": 14400,
      "customerPhone": "132****5555",
      "createdAt": "2026-09-12 16:00",
      "creator": "销售-赵**",
      "signers": [
        {
          "name": "周九",
          "type": "客户",
          "read": false
        },
        {
          "name": "深圳ZZ家政服务有限公司",
          "type": "主体",
          "read": false
        }
      ],
      "tpl": "育婴师服务三方合同",
      "status": "草稿",
      "signedAt": "",
      "evidenceNo": "",
      "signRecords": [
        {
          "action": "合同生成",
          "time": "2026-09-12 16:00",
          "operator": "销售-赵**",
          "note": "存草稿：客户先看合同，定金到账后再发起签署"
        }
      ]
    },
    {
      "id": 6,
      "code": "HT20260915002",
      "orderNo": "DD20260914002",
      "biz": "月嫂",
      "amount": 15600,
      "customerPhone": "131****4444",
      "createdAt": "2026-09-15 10:00",
      "creator": "销售-王**",
      "signers": [
        {
          "name": "吴十",
          "type": "客户",
          "read": true
        },
        {
          "name": "广州YY家政服务有限公司",
          "type": "主体",
          "read": false
        }
      ],
      "tpl": "月嫂服务三方合同",
      "status": "拒签",
      "signedAt": "",
      "evidenceNo": "",
      "signRecords": [
        {
          "action": "合同生成",
          "time": "2026-09-15 10:00",
          "operator": "系统",
          "note": "按签约主体自动匹配模板"
        },
        {
          "action": "客户已读",
          "time": "2026-09-15 15:00",
          "operator": "吴十",
          "note": "客户已查看合同全文"
        },
        {
          "action": "客户拒签",
          "time": "2026-09-15 16:30",
          "operator": "吴十",
          "note": "客户拒绝签署"
        }
      ]
    },
    {
      "id": 7,
      "code": "HT20260916001",
      "orderNo": "DD20260916001",
      "biz": "育婴师",
      "amount": 14400,
      "customerPhone": "130****3333",
      "createdAt": "2026-09-16 11:00",
      "creator": "销售-李**",
      "signers": [
        {
          "name": "郑一",
          "type": "客户",
          "read": true
        },
        {
          "name": "上海XX家政有限公司",
          "type": "主体",
          "read": false
        }
      ],
      "tpl": "育婴师服务三方合同",
      "status": "过期",
      "signedAt": "",
      "evidenceNo": "",
      "signRecords": [
        {
          "action": "合同生成",
          "time": "2026-09-16 11:00",
          "operator": "系统",
          "note": "按签约主体自动匹配模板"
        },
        {
          "action": "发起签署",
          "time": "2026-09-17 10:30",
          "operator": "系统",
          "note": "定金到账后发起，签署链接已发送"
        },
        {
          "action": "客户已读",
          "time": "2026-09-18 09:00",
          "operator": "郑一",
          "note": "客户已查看合同全文"
        },
        {
          "action": "签署过期",
          "time": "2026-09-24 10:30",
          "operator": "系统",
          "note": "超过7天未签署，链接过期"
        }
      ]
    },
    {
      "id": 8,
      "code": "HT20260820005",
      "orderNo": "DD20260820005",
      "orderStatus": "服务完成",
      "biz": "月嫂",
      "amount": 15600,
      "customerPhone": "137****8888",
      "createdAt": "2026-08-20 09:00",
      "creator": "销售-赵**",
      "signMode": "线下签署",
      "signers": [
        {
          "name": "王五",
          "type": "客户",
          "read": true
        },
        {
          "name": "上海XX家政有限公司",
          "type": "主体",
          "read": true
        },
        {
          "name": "王春梅",
          "type": "护理人员",
          "read": true
        }
      ],
      "tpl": "月嫂服务三方合同",
      "status": "完成",
      "signedAt": "2026-08-20 09:15",
      "customerSignedAt": "2026-08-20 09:15",
      "evidenceNo": "EV20260820005",
      "signRecords": [
        {
          "action": "合同生成",
          "time": "2026-08-20 09:00",
          "operator": "销售-赵**",
          "note": "手动发起合同"
        },
        {
          "action": "线下已签订 · 补录",
          "time": "2026-08-20 09:15",
          "operator": "销售-赵**",
          "note": "签署时间 2026-08-20 09:15，三方线下签字，附件 1 个"
        }
      ]
    },
    {
      "id": 9,
      "code": "HT20260815009",
      "orderNo": "DD20260815009",
      "orderStatus": "已签署未服务",
      "biz": "月嫂",
      "amount": 24486,
      "customerPhone": "136****9999",
      "createdAt": "2026-08-15 16:00",
      "creator": "销售-王**",
      "signers": [
        {
          "name": "陈六",
          "type": "客户",
          "read": true
        },
        {
          "name": "广州YY家政服务有限公司",
          "type": "主体",
          "read": true
        },
        {
          "name": "李淑华",
          "type": "护理人员",
          "read": true
        }
      ],
      "tpl": "月嫂服务三方合同",
      "status": "完成",
      "signedAt": "2026-08-15 16:40",
      "evidenceNo": "EV20260815009",
      "signRecords": [
        {
          "action": "合同生成",
          "time": "2026-08-15 16:00",
          "operator": "系统",
          "note": "按签约主体自动匹配模板"
        },
        {
          "action": "客户签署",
          "time": "2026-08-15 16:35",
          "operator": "陈六",
          "note": "实名认证 + 电子签署"
        },
        {
          "action": "公司盖章",
          "time": "2026-08-15 16:38",
          "operator": "系统",
          "note": "调用广州YY授权公章自动落印"
        },
        {
          "action": "护理人员签署",
          "time": "2026-08-15 16:39",
          "operator": "李淑华",
          "note": "护理人员完成电子签署"
        },
        {
          "action": "合同完成",
          "time": "2026-08-15 16:40",
          "operator": "E签宝",
          "note": "签署完成回调"
        }
      ]
    },
    {
      "id": 10,
      "code": "HT20260805002",
      "orderNo": "DD20260805002",
      "orderStatus": "服务完成",
      "biz": "月嫂",
      "amount": 22386,
      "customerPhone": "133****6666",
      "createdAt": "2026-08-05 15:00",
      "creator": "销售-李**",
      "signers": [
        {
          "name": "赵八",
          "type": "客户",
          "read": true
        },
        {
          "name": "上海XX家政有限公司",
          "type": "主体",
          "read": true
        },
        {
          "name": "刘桂芳",
          "type": "护理人员",
          "read": true
        }
      ],
      "tpl": "月嫂服务三方合同",
      "status": "完成",
      "signedAt": "2026-08-05 15:30",
      "evidenceNo": "EV20260805002",
      "signRecords": [
        {
          "action": "合同生成",
          "time": "2026-08-05 15:00",
          "operator": "系统",
          "note": "按签约主体自动匹配模板"
        },
        {
          "action": "客户签署",
          "time": "2026-08-05 15:25",
          "operator": "赵八",
          "note": "实名认证 + 电子签署"
        },
        {
          "action": "公司盖章",
          "time": "2026-08-05 15:28",
          "operator": "系统",
          "note": "调用上海XX家政授权公章自动落印"
        },
        {
          "action": "护理人员签署",
          "time": "2026-08-05 15:29",
          "operator": "刘桂芳",
          "note": "护理人员完成电子签署"
        },
        {
          "action": "合同完成",
          "time": "2026-08-05 15:30",
          "operator": "E签宝",
          "note": "签署完成回调"
        }
      ]
    },
    {
      "id": 11,
      "code": "HT20260818006",
      "orderNo": "DD20260818006",
      "orderStatus": "已签署未服务",
      "biz": "养老",
      "amount": 9810,
      "customerPhone": "138****2222",
      "createdAt": "2026-08-18 13:00",
      "creator": "销售-赵**",
      "signers": [
        {
          "name": "孙二",
          "type": "客户",
          "read": true
        },
        {
          "name": "上海XX照护有限公司",
          "type": "主体",
          "read": true
        },
        {
          "name": "赵玉兰",
          "type": "护理人员",
          "read": true
        }
      ],
      "tpl": "养老服务三方合同",
      "status": "完成",
      "signedAt": "2026-08-18 13:20",
      "evidenceNo": "EV20260818006",
      "signRecords": [
        {
          "action": "合同生成",
          "time": "2026-08-18 13:00",
          "operator": "系统",
          "note": "按签约主体自动匹配模板"
        },
        {
          "action": "客户签署",
          "time": "2026-08-18 13:15",
          "operator": "孙二",
          "note": "实名认证 + 电子签署"
        },
        {
          "action": "公司盖章",
          "time": "2026-08-18 13:18",
          "operator": "系统",
          "note": "调用上海XX照护授权公章自动落印"
        },
        {
          "action": "护理人员签署",
          "time": "2026-08-18 13:19",
          "operator": "赵玉兰",
          "note": "护理人员完成电子签署"
        },
        {
          "action": "合同完成",
          "time": "2026-08-18 13:20",
          "operator": "E签宝",
          "note": "签署完成回调"
        }
      ]
    }
  ];
  const CONTRACTS_SEED_VER = '2026-10-23a';
  const contractStore = (typeof SharedStore !== 'undefined') ? SharedStore : null;
  const storedContracts = contractStore ? contractStore.loadStore('ymContracts', null) : null;
  const CONTRACTS = (storedContracts && storedContracts.ver === CONTRACTS_SEED_VER && Array.isArray(storedContracts.list))
    ? storedContracts.list : deep(CONTRACTS_SEED);
  const saveContractStore = () => {
    if (contractStore) contractStore.saveStore('ymContracts', { ver: CONTRACTS_SEED_VER, list: CONTRACTS });
  };
  saveContractStore();
  // 订单里的合同摘要与首签时间从合同记录派生，订单页/客户页不再各自维护
  const syncOrderContractSummaries = () => {
    ORDERS.forEach(o => {
      const list = CONTRACTS.filter(c => c.orderNo === o.orderNo);
      o.contracts = list.map(c => ({ code: c.code, tpl: c.tpl, status: c.status, signedAt: c.signedAt || '' }));
      const signed = list.map(c => c.signedAt).filter(Boolean).sort();
      if (signed.length) o.firstSignAt = signed[0];
    });
  };
  syncOrderContractSummaries();
  const contracts = () => clone(CONTRACTS);
  const contractsOfOrder = (orderNo) => clone(CONTRACTS.filter(c => c.orderNo === orderNo));
  const upsertContract = (obj) => {
    const i = CONTRACTS.findIndex(c => c.code === obj.code);
    if (i > -1) CONTRACTS[i] = deep(obj); else CONTRACTS.push(deep(obj));
    saveContractStore();
    syncOrderContractSummaries();
    const o = ORDERS.find(x => x.orderNo === obj.orderNo);
    if (o) upsertOrder(o);
    return deep(obj);
  };
  const removeContract = (code) => {
    const i = CONTRACTS.findIndex(c => c.code === code);
    if (i < 0) return false;
    const orderNo = CONTRACTS[i].orderNo;
    CONTRACTS.splice(i, 1);
    saveContractStore();
    syncOrderContractSummaries();
    const o = ORDERS.find(x => x.orderNo === orderNo);
    if (o) upsertOrder(o);
    return true;
  };
  // 签署完成联动：锁档→定档、订单→已签署未服务、首签时间刷新
  const signContractEffects = (orderNo, code) => {
    const o = ORDERS.find(x => x.orderNo === orderNo);
    const res = { flipped: '', orderStatus: '', released: [] };
    if (!o) return res;
    const c = CONTRACTS.find(x => x.code === code);
    const caregiver = ((c && c.signers) || []).find(s => s.type === '护理人员')?.name
      || o.caregiver
      || ((o.schedules || []).find(s => s.status === 'locked') || {}).staffName
      || '';
    const scheds = (Array.isArray(o.schedules) && o.schedules.length) ? o.schedules : (o.schedule ? [o.schedule] : []);
    let lock = scheds.find(s => s.status === 'locked' && s.staffName === caregiver);
    if (!lock) {
      const locked = scheds.filter(s => s.status === 'locked');
      if (locked.length === 1) lock = locked[0];
    }
    if (lock) {
      lock.status = 'booked';
      lock.bookTime = new Date().toLocaleString();
      o.caregiver = o.caregiver || lock.staffName;
      const r = STAFF.find(s => s.name === lock.staffName);
      if (r && !o.caregiverIdNo) o.caregiverIdNo = r.idNumber || '';
      res.flipped = lock.staffName;
      o.schedule = deep(lock);
      // 同订单其他未选中的锁档：签约选定丙方后即释放（释放即删除该档期段，空闲态由派生得出）
      if (Array.isArray(o.schedules)) {
        const releasedNames = o.schedules.filter(s => s !== lock && s.status === 'locked').map(s => s.staffName);
        if (releasedNames.length) {
          o.schedules = o.schedules.filter(s => s === lock || s.status !== 'locked');
          res.released = releasedNames;
        }
      }
    } else if (!o.caregiver && caregiver) {
      o.caregiver = caregiver;
      const r = STAFF.find(s => s.name === caregiver);
      if (r && !o.caregiverIdNo) o.caregiverIdNo = r.idNumber || '';
    }
    if (!o.status || o.status === '意向订单') o.status = '已签署未服务';
    o.contractNo = code;
    res.orderStatus = o.status;
    syncOrderContractSummaries();
    upsertOrder(o);
    return res;
  };
  // 合同签署后把定档段写回订单（订单详情的排期页签直接可见）
  const upsertOrderSchedule = (orderNo, schedule) => {
    const o = ORDERS.find(x => x.orderNo === orderNo);
    if (!o || !schedule) return null;
    if (!Array.isArray(o.schedules)) o.schedules = [];
    const key = (s) => String(s.staffId) + '|' + (s.startDate || s.period || '');
    const rec = o.schedules.find(s => key(s) === key(schedule));
    if (rec) Object.assign(rec, deep(schedule)); else o.schedules.push(deep(schedule));
    o.schedule = deep(o.schedules.find(s => s.status === 'serving')
      || o.schedules.find(s => s.status === 'booked')
      || o.schedules.find(s => s.status === 'locked')
      || o.schedules[o.schedules.length - 1]);
    upsertOrder(o);
    return deep(o.schedule);
  };
  // 合同甲方栏待补清单（客户详情与合同页共用一套口径）
  const missingCustomerSignFields = (c) => {
    if (!c) return [];
    return [['idNumber', '证件号码'], ['partyRel', '与服务对象的关系'], ['homeAddr', '常住地址'],
      ['emergName', '紧急联系人'], ['emergRel', '联系人关系'], ['emergPhone', '联系人电话']]
      .filter(([k]) => !c[k]).map(([key, label]) => ({ key, label }));
  };

  // ==================== 结算单（订单维度 · 唯一源） ====================
  // 结算单在收到第一笔易宝收款后自动生成，一个订单对应一个结算单（1:1）。
  // 结算项来源=已审批单据（工资单/佣金结算单/佣金审批单），结算单仅执行签约主体留存的分账。
  // 可分账金额 = 易宝收款 − 易宝退款（线下收款不参与分账）。
  const SETTLEMENTS_SEED = [
    {
      settlementNo: 'JS20260915001',
      orderNo: 'DD20260901003',
      createdAt: '2026-09-01 10:30',
      splitBatch: '',
      items: [
        { id: 'JS20260915001-1', type: '月嫂劳务报酬', stage: '第1次结算（服务中）', amount: 2000, auditStatus: '已通过', splitStatus: '待分账', settledAt: '', source: 'GZ20260901001', sourceType: '工资单', sourcePerson: '刘**' },
        { id: 'JS20260915001-2', type: '客户推荐佣金', stage: '客户阶梯第1单 固定200元', amount: 200, auditStatus: '已通过', splitStatus: '已分账', settledAt: '2026-09-10 14:30', source: 'YJ20260901001', sourceType: '佣金结算单', sourcePerson: '王某' },
        { id: 'JS20260915001-3', type: '签约主体留存', stage: '订单结束', amount: 800, auditStatus: '已通过', splitStatus: '待分账', settledAt: '', source: '', sourceType: '', sourcePerson: '' }
      ],
      logs: [
        { id: 1, time: '2026-09-01 10:30', content: '结算单生成（收到首笔易宝收款 SK20260901012）', operator: '系统' }
      ]
    },
    {
      settlementNo: 'JS20260915008',
      orderNo: 'DD20260828011',
      createdAt: '2026-08-28 15:00',
      splitBatch: 'FZ20260915002',
      items: [
        { id: 'JS20260915008-1', type: '月嫂劳务报酬', stage: '第1次结算（服务中）', amount: 8000, auditStatus: '已通过', splitStatus: '已分账', settledAt: '2026-09-05 10:00', source: 'GZ20260828001', sourceType: '工资单', sourcePerson: '陈**' },
        { id: 'JS20260915008-2', type: '月嫂劳务报酬', stage: '第2次结算（服务中）', amount: 6000, auditStatus: '已通过', splitStatus: '待分账', settledAt: '', source: 'GZ20260915001', sourceType: '工资单', sourcePerson: '陈**' },
        { id: 'JS20260915008-3', type: '客户推荐佣金', stage: '客户阶梯第1单 固定200元', amount: 200, auditStatus: '已通过', splitStatus: '已分账', settledAt: '2026-09-10 14:30', source: 'YJ20260828001', sourceType: '佣金结算单', sourcePerson: '周某' },
        { id: 'JS20260915008-4', type: '护理人员推荐佣金', stage: '线索达成·个人钱包', amount: 500, auditStatus: '已通过', splitStatus: '待分账', settledAt: '', source: 'SP2026082602 · 陈秀英 138****5678', sourceType: '佣金审批单', sourcePerson: '推荐人 刘姐 · 活动价锁定' },
        { id: 'JS20260915008-5', type: '签约主体留存', stage: '订单结束', amount: 5300, auditStatus: '已通过', splitStatus: '待分账', settledAt: '', source: '', sourceType: '', sourcePerson: '' }
      ],
      logs: [
        { id: 1, time: '2026-08-28 15:00', content: '结算单生成（收到首笔易宝收款 SK20260828009）', operator: '系统' },
        { id: 2, time: '2026-09-05 10:00', content: '月嫂劳务报酬 GZ20260828001 分账成功 ¥8,000', operator: '系统' },
        { id: 3, time: '2026-09-10 14:30', content: '客户推荐佣金 YJ20260828001 分账成功 ¥200', operator: '系统' },
        { id: 4, time: '2026-09-15 10:30', content: '发起签约主体留存分账，批次 FZ20260915002', operator: '财务-陈' }
      ]
    },
    {
      settlementNo: 'JS20260915010',
      orderNo: 'DD20260820005',
      createdAt: '2026-09-14 10:00',
      splitBatch: '',
      items: [
        { id: 'JS20260915010-1', type: '月嫂劳务报酬', stage: '第1次结算（服务中）', amount: 8000, auditStatus: '已通过', splitStatus: '已分账', settledAt: '2026-09-14 14:30', source: 'GZ20260914001', sourceType: '工资单', sourcePerson: '赵**（劳务合作）' },
        { id: 'JS20260915010-2', type: '月嫂劳务报酬', stage: '第1次结算（服务中）', amount: 3600, auditStatus: '已通过', splitStatus: '不参与分账', settledAt: '2026-09-14 14:30', source: 'GZ20260914002', sourceType: '工资单', sourcePerson: '钱**（员工制）' },
        { id: 'JS20260915010-3', type: '护理人员推荐佣金', stage: '线索达成·个人钱包', amount: 500, auditStatus: '已通过', splitStatus: '已分账', settledAt: '2026-09-25 10:00', source: 'SP2026092003 · 王春梅 137****9012', sourceType: '佣金审批单', sourcePerson: '推荐人 张阿姨' },
        { id: 'JS20260915010-4', type: '签约主体留存', stage: '订单结束', amount: 7100, auditStatus: '已通过', splitStatus: '待分账', settledAt: '', source: '', sourceType: '', sourcePerson: '' }
      ],
      logs: [
        { id: 1, time: '2026-09-14 10:00', content: '结算单生成（收到首笔易宝收款 SK20260914021）', operator: '系统' },
        { id: 2, time: '2026-09-14 14:30', content: '月嫂劳务报酬 GZ20260914001 分账成功 ¥8,000（赵** 劳务合作）', operator: '系统' },
        { id: 3, time: '2026-09-14 14:30', content: '月嫂劳务报酬 GZ20260914002 不参与分账 ¥3,600（钱** 员工制，财务线下发放）', operator: '系统' },
        { id: 4, time: '2026-09-25 10:00', content: '护理人员推荐佣金 SP2026092003 分账成功 ¥500', operator: '系统' }
      ]
    },
    {
      settlementNo: 'JS20260815001',
      orderNo: 'DD20260815009',
      createdAt: '2026-09-13 09:40',
      splitBatch: '',
      items: [
        { id: 'JS20260815001-1', type: '月嫂劳务报酬', stage: '第1次结算（服务中）', amount: 9000, auditStatus: '已通过', splitStatus: '已分账', settledAt: '2026-09-13 10:00', source: 'GZ20260913001', sourceType: '工资单', sourcePerson: '周**' },
        { id: 'JS20260815001-2', type: '月嫂劳务报酬', stage: '第2次结算（服务中）', amount: 7000, auditStatus: '已通过', splitStatus: '待分账', settledAt: '', source: 'GZ20260928001', sourceType: '工资单', sourcePerson: '周**' },
        { id: 'JS20260815001-3', type: '客户推荐佣金', stage: '客户阶梯第1单 固定200元', amount: 200, auditStatus: '已通过', splitStatus: '已分账', settledAt: '2026-09-16 14:30', source: 'YJ20260915001', sourceType: '佣金结算单', sourcePerson: '吴某' },
        { id: 'JS20260815001-4', type: '签约主体留存', stage: '订单结束', amount: 5800, auditStatus: '已通过', splitStatus: '待分账', settledAt: '', source: '', sourceType: '', sourcePerson: '' }
      ],
      logs: [
        { id: 1, time: '2026-09-13 09:40', content: '结算单生成（收到首笔易宝收款 SK20260913008）', operator: '系统' },
        { id: 2, time: '2026-09-13 10:00', content: '月嫂劳务报酬 GZ20260913001 分账成功 ¥9,000', operator: '系统' },
        { id: 3, time: '2026-09-16 14:30', content: '客户推荐佣金 YJ20260915001 分账成功 ¥200', operator: '系统' }
      ]
    },
    {
      settlementNo: 'JS20260810001',
      orderNo: 'DD20260810004',
      createdAt: '2026-08-10 09:30',
      splitBatch: '',
      items: [
        { id: 'JS20260810001-1', type: '月嫂劳务报酬', stage: '第1次结算（服务中）', amount: 4500, auditStatus: '已通过', splitStatus: '已分账', settledAt: '2026-08-25 10:00', source: 'GZ20260810001', sourceType: '工资单', sourcePerson: '冯**' },
        { id: 'JS20260810001-2', type: '月嫂劳务报酬', stage: '第2次结算（服务中）', amount: 3000, auditStatus: '已通过', splitStatus: '待分账', settledAt: '', source: 'GZ20260825001', sourceType: '工资单', sourcePerson: '冯**' },
        { id: 'JS20260810001-3', type: '签约主体留存', stage: '订单结束', amount: 2310, auditStatus: '已通过', splitStatus: '待分账', settledAt: '', source: '', sourceType: '', sourcePerson: '' }
      ],
      logs: [
        { id: 1, time: '2026-08-10 09:30', content: '结算单生成（收到首笔易宝收款 SK20260810004）', operator: '系统' },
        { id: 2, time: '2026-08-25 10:00', content: '月嫂劳务报酬 GZ20260810001 分账成功 ¥4,500', operator: '系统' }
      ]
    },
    {
      settlementNo: 'JS20260910002',
      orderNo: 'DD20260805002',
      createdAt: '2026-07-28 14:00',
      splitBatch: '',
      items: [
        { id: 'JS20260910002-1', type: '月嫂劳务报酬', stage: '第1次结算（服务中）', amount: 12000, auditStatus: '已通过', splitStatus: '已分账', settledAt: '2026-08-31 10:00', source: 'GZ20260831002', sourceType: '工资单', sourcePerson: '刘**' },
        { id: 'JS20260910002-2', type: '护理人员推荐佣金', stage: '线索达成·个人钱包', amount: 500, auditStatus: '已通过', splitStatus: '待分账', settledAt: '', source: 'SP2026083101 · 刘桂芳 139****1234', sourceType: '佣金审批单', sourcePerson: '推荐人 张阿姨' },
        { id: 'JS20260910002-3', type: '签约主体留存', stage: '订单结束', amount: 5800, auditStatus: '已通过', splitStatus: '待分账', settledAt: '', source: '', sourceType: '', sourcePerson: '' }
      ],
      logs: [
        { id: 1, time: '2026-07-28 14:00', content: '结算单生成（收到首笔易宝收款 SK20260728001）', operator: '系统' },
        { id: 2, time: '2026-08-31 10:00', content: '月嫂劳务报酬 GZ20260831002 分账成功 ¥12,000', operator: '系统' },
        { id: 3, time: '2026-09-10 14:00', content: '退款申请 TKD2026091001 ¥2,000 提交，可分账金额冲减', operator: '陈淑怡' },
        { id: 4, time: '2026-09-11 09:00', content: '退款 TKD2026091001 审批通过，资金发放中', operator: '财务-陈' },
        { id: 5, time: '2026-09-12 10:00', content: '退款 TKD2026091001 到账成功 ¥2,000', operator: '系统' }
      ]
    },
    {
      settlementNo: 'JS20260818001',
      orderNo: 'DD20260818006',
      createdAt: '2026-08-18 13:20',
      splitBatch: '',
      items: [
        { id: 'JS20260818001-1', type: '月嫂劳务报酬', stage: '第1次结算（服务中）', amount: 4500, auditStatus: '已通过', splitStatus: '已分账', settledAt: '2026-09-02 10:00', source: 'GZ20260818001', sourceType: '工资单', sourcePerson: '褚**' },
        { id: 'JS20260818001-2', type: '月嫂劳务报酬', stage: '第2次结算（服务中）', amount: 2700, auditStatus: '已通过', splitStatus: '待分账', settledAt: '', source: 'GZ20260902001', sourceType: '工资单', sourcePerson: '褚**' },
        { id: 'JS20260818001-3', type: '护理人员推荐佣金', stage: '线索达成·个人钱包', amount: 300, auditStatus: '已通过', splitStatus: '已分账', settledAt: '2026-09-06 10:00', source: 'SP2026082501 · 新手价 300', sourceType: '佣金审批单', sourcePerson: '推荐人 郑姐' },
        { id: 'JS20260818001-4', type: '签约主体留存', stage: '订单结束', amount: 2310, auditStatus: '已通过', splitStatus: '待分账', settledAt: '', source: '', sourceType: '', sourcePerson: '' }
      ],
      logs: [
        { id: 1, time: '2026-08-18 13:20', content: '结算单生成（收到首笔易宝收款 SK20260818006）', operator: '系统' },
        { id: 2, time: '2026-09-02 10:00', content: '月嫂劳务报酬 GZ20260818001 分账成功 ¥4,500', operator: '系统' },
        { id: 3, time: '2026-09-06 10:00', content: '护理人员推荐佣金 SP2026082501 分账成功 ¥300', operator: '系统' }
      ]
    }
  ];

  const SETTLEMENTS_SEED_VER = '2026-10-21a';
  const settleStore = (typeof SharedStore !== 'undefined') ? SharedStore : null;
  const storedSettlements = settleStore ? settleStore.loadStore('ymSettlements', null) : null;
  const SETTLEMENTS = (storedSettlements && storedSettlements.ver === SETTLEMENTS_SEED_VER && Array.isArray(storedSettlements.list)) ? storedSettlements.list : deep(SETTLEMENTS_SEED);
  if (settleStore) settleStore.saveStore('ymSettlements', { ver: SETTLEMENTS_SEED_VER, list: SETTLEMENTS });
  const saveSettleStore = () => { if (settleStore) settleStore.saveStore('ymSettlements', { ver: SETTLEMENTS_SEED_VER, list: SETTLEMENTS }); };

  // 结算单列表视图：从订单派生头部信息，结算项从 SETTLEMENTS 取
  const settlementList = () => {
    return SETTLEMENTS.map(s => {
      const o = ORDERS.find(x => x.orderNo === s.orderNo);
      if (!o) return null;
      return {
        orderNo: s.orderNo,
        settlementNo: s.settlementNo,
        customer: o.customer,
        entity: o.entity,
        biz: o.biz,
        totalDays: o.days,
        contractNo: o.contractNo || '',
        createdAt: s.createdAt,
        items: deep(s.items),
        logs: deep(s.logs || [])
      };
    }).filter(Boolean);
  };

  // 单个结算单详情：合并订单信息 + 结算项 + 收退款记录
  const settlementByOrder = (orderNo) => {
    const s = SETTLEMENTS.find(x => x.orderNo === orderNo);
    if (!s) return null;
    const o = ORDERS.find(x => x.orderNo === orderNo);
    if (!o) return null;
    // 护理人员列表从订单排期/工资单派生
    const staffMap = {};
    (s.items || []).forEach(it => {
      if (it.type === '月嫂劳务报酬' && it.sourcePerson) {
        const name = it.sourcePerson.replace(/（.*）/, '');
        const emp = it.sourcePerson.includes('员工制') ? '员工制' : '劳务合作';
        if (!staffMap[name]) staffMap[name] = { id: Object.keys(staffMap).length + 1, name, position: o.biz === '养老' ? '养老护工' : '月嫂', employment: emp };
      }
    });
    // 补充订单排期中的护理人员
    const scheds = Array.isArray(o.schedules) ? o.schedules : (o.schedule ? [o.schedule] : []);
    scheds.forEach(sc => {
      if (sc.staffName && !staffMap[sc.staffName]) {
        const st = STAFF.find(x => x.name === sc.staffName);
        staffMap[sc.staffName] = { id: Object.keys(staffMap).length + 1, name: sc.staffName, position: st ? (st.profiles && Object.keys(st.profiles)[0]) || '月嫂' : '月嫂', employment: st && st.profiles ? (st.profiles[Object.keys(st.profiles)[0]] || {}).employment || '劳务合作' : '劳务合作' };
      }
    });
    // 推荐人信息
    const custRefItem = (s.items || []).find(i => i.type === '客户推荐佣金');
    const svcRefItem = (s.items || []).find(i => i.type === '护理人员推荐佣金');
    const custRef = CUSTOMERS.find(c => c.name === o.customer);
    return {
      orderNo: s.orderNo,
      settlementNo: s.settlementNo,
      customer: o.customer,
      entity: o.entity,
      biz: o.biz,
      totalDays: o.days,
      contractNo: o.contractNo || '',
      createdAt: s.createdAt,
      splitBatch: s.splitBatch || '',
      staffList: Object.values(staffMap),
      custReferrer: custRefItem ? custRefItem.sourcePerson : '—',
      custReferrerType: custRefItem ? '个人·1单1结' : '',
      svcReferrer: svcRefItem ? (svcRefItem.sourcePerson || '').replace('推荐人 ', '').split(' ·')[0] : '—',
      svcReferrerType: svcRefItem ? '个人·钱包' : '',
      payments: deep(o.payments || []).map((p, i) => ({
        id: i + 1,
        payTime: p.time,
        transNo: p.payNo,
        payType: p.type,
        payMethod: p.method,
        channel: p.method === '动态支付码' ? '易宝' : '线下',
        entity: o.entity,
        amount: p.amount,
        receiver: '张会计',
        receiverDept: '财务部'
      })),
      refunds: deep(o.refunds || []).map((r, i) => ({
        id: i + 1,
        createTime: r.time || r.createTime,
        initiator: r.initiator || '陈淑怡',
        initiatorDept: r.initiatorDept || '运营部-售后组',
        refundReason: r.reason || r.refundReason || '客户申请退款',
        amount: r.amount,
        status: r.status || '已通过',
        fundStatus: r.fundStatus || '退款成功',
        channel: r.channel || '易宝',
        payNo: r.payNo,
        receiptNo: r.receiptNo || '',
        yeepayRefundNo: r.yeepayRefundNo || ''
      })),
      items: deep(s.items),
      logs: deep(s.logs || [])
    };
  };

  // 更新结算项分账状态
  const updateSettlementItem = (settlementNo, itemId, patch) => {
    const s = SETTLEMENTS.find(x => x.settlementNo === settlementNo);
    if (!s) return false;
    const it = s.items.find(x => x.id === itemId);
    if (!it) return false;
    Object.assign(it, patch);
    saveSettleStore();
    return true;
  };

  // 添加结算单操作日志
  const addSettlementLog = (settlementNo, content, operator) => {
    const s = SETTLEMENTS.find(x => x.settlementNo === settlementNo);
    if (!s) return false;
    if (!s.logs) s.logs = [];
    s.logs.push({ id: s.logs.length + 1, time: new Date().toLocaleString('zh-CN'), content, operator: operator || '系统' });
    saveSettleStore();
    return true;
  };

  return { orders, contractOrders, contracts, contractsOfOrder, upsertContract, removeContract, signContractEffects, upsertOrderSchedule, missingCustomerSignFields, customers, customerListForOrder, customerManageTable, getCustomerByName, customerByKey, homeAddrOf, nextCustomerCode, nextOrderNo, upsertCustomer, upsertOrder,
    receivedOfOrder, refundedOfOrder, pendingOfOrder,
    salaryList, salariesOfStaff, staffList, staffByName, upsertStaff, nextStaffId, nextStaffCode, caregiverRoster, scheduleStaffView, staffTagsById, staffLeadIndex, certExpiry, ageOf, JOB_LEVELS,
    STAFF_FIELDS, emptyStaffProfile, skillGroupsOf, skillCandidatesOf, zodiacOf, constellationOf,
    leadList, upsertLead, nextLeadId, nextLeadNo, LEAD_FIELDS, convertLeadToCustomer, phoneTaken, matchEntity, resetCrmDemo, matchScrmExternal, wecomIdTaken,
    BIZ_TYPES, CUSTOMER_STAGES, CURRENT_USER, orgTree, saveOrgTree, salesDepts, consultantsOf, allConsultants,
    referrerCustomers, upsertReferrer, referrerOfCustomer, syncContractToShared,
    settlementList, settlementByOrder, updateSettlementItem, addSettlementLog };
})();
