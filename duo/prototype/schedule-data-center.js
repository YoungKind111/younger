/**
 * 统一档期数据中心 - 数据模型与状态管理
 * 
 * 核心概念：
 * 1. 档期（Schedule）：护理人员的时间占用记录
 * 2. 档期订单关联（ScheduleOrderRelation）：档期与订单的关联关系（多对一）
 * 3. 档期生命周期：锁档 → 定档 → 服务中 → 完成；请假为占用态，释放即删除
 * 
 * 关键设计：
 * - 一个档期记录只能关联一个订单
 * - 一个订单可以占用多个护理人员的多个档期（如26天订单，A护理人员服务前10天，B护理人员服务后16天）
 * - 销售锁档时就应该有订单（锁档时创建订单或关联已有订单）
 */

// ==================== 数据模型定义 ====================

/**
 * 档期状态枚举
 * 没有档期记录的日期就是空白，不设「空闲」状态；请假是占用态，会挡住锁档与换人。
 */
const ScheduleStatus = {
  LOCKED: 'locked',       // 锁档（销售临时锁定，24小时时效）
  BOOKED: 'booked',       // 已定档（客户已付定金+签合同）
  SERVING: 'serving',     // 服务中（护理人员已上户）
  COMPLETED: 'completed', // 已完成（服务结束，保留历史）
  LEAVE: 'leave'          // 请假（人员不可派单的占用时段）
};

const LOCK_HOURS = 24;

/**
 * 释放原因枚举（存 code，页面按 label 展示）
 */
const ReleaseReason = {
  CUSTOMER_CANCEL: 'customer_cancel',   // 客户取消（含订单取消）
  REFUND: 'refund',                     // 退款
  STAFF_CHANGE: 'staff_change',         // 换人
  LOCK_EXPIRED: 'lock_expired',         // 锁档超时
  MANUAL_RELEASE: 'manual_release',     // 手动释放
  LEAVE_ENDED: 'leave_ended',           // 销假
  CONTRACT_SIGNED: 'contract_signed'    // 签约选定丙方，其余锁档释放
};

const ReleaseReasonText = {
  customer_cancel: '客户取消',
  refund: '退款',
  staff_change: '换人',
  lock_expired: '锁档超时',
  manual_release: '手动释放',
  leave_ended: '销假',
  contract_signed: '签约释放'
};

const RELEASE_REASON_ALIAS = {
  '订单取消': 'customer_cancel',
  '客户取消': 'customer_cancel',
  '退款': 'refund',
  '换人': 'staff_change',
  '换人（服务中）': 'staff_change',
  '换人（服务前）': 'staff_change',
  '锁档超时': 'lock_expired',
  '锁档超时24小时自动释放': 'lock_expired',
  '手动释放': 'manual_release',
  '销假': 'leave_ended',
  '结束请假': 'leave_ended',
  '签约释放': 'contract_signed',
  '合同签署释放': 'contract_signed'
};

const normalizeReleaseReason = (reason) => RELEASE_REASON_ALIAS[reason] || reason || '';
const releaseReasonText = (reason) => ReleaseReasonText[normalizeReleaseReason(reason)] || reason || '';

/**
 * 档期记录数据结构
 */
class ScheduleRecord {
  constructor(data) {
    this.id = data.id || null;                    // 档期ID
    this.staffId = data.staffId;                  // 护理人员ID
    this.staffName = data.staffName;              // 护理人员姓名
    this.staffTags = data.staffTags || [];        // 人员标签 [{ job 岗位, serviceLevel 当前级别 }]，由护理人员档案派生，一人多岗逐岗列出
    this.biz = data.biz || '';                    // 业务类型（月嫂/育婴师/养老），用于匹配岗位快照

    this.jobSnapshot = data.jobSnapshot || '';        // 定档/上户时快照的岗位
    this.levelSnapshot = data.levelSnapshot || '';    // 定档/上户时快照的级别（育婴师/养老可为空）
    
    this.startDate = data.startDate;              // 开始日期
    this.endDate = data.endDate;                  // 结束日期
    this.period = (this.startDate && this.endDate)
      ? `${this.startDate} ~ ${this.endDate}`
      : (data.period || '');                      // 展示周期由起止日期生成
    this.days = data.days || 0;                   // 服务天数
    
    this.status = data.status || null;            // 档期状态（没有记录的日期为空白，不设空闲态）
    
    // 时间戳记录
    this.lockTime = data.lockTime || null;        // 锁档时间
    const lockBase = this.lockTime ? new Date(this.lockTime).getTime() : NaN;
    this.lockExpireAt = data.lockExpireAt
      || (!isNaN(lockBase) && this.status === ScheduleStatus.LOCKED
        ? new Date(lockBase + LOCK_HOURS * 3600 * 1000).toISOString()
        : null);                                  // 锁档失效时间（具体时刻，不用「24小时」文本）
    this.bookTime = data.bookTime || null;        // 定档时间
    this.startServiceTime = data.startServiceTime || null;  // 上户时间
    this.completeTime = data.completeTime || null;          // 完成时间
    
    // 关联信息（一个档期只能关联一个订单）
    this.orderId = data.orderId || null;          // 关联订单ID
    this.orderNo = data.orderNo || null;          // 关联订单号
    this.customerId = data.customerId || null;    // 客户ID（可由订单回查）
    this.customer = data.customer || null;        // 客户姓名
    this.customerPhone = data.customerPhone || null;  // 客户电话
    
    // 备注
    this.remark = data.remark || '';              // 备注信息
    
    // 元数据
    this.createdAt = data.createdAt || new Date().toISOString();
    this.updatedAt = data.updatedAt || new Date().toISOString();
    this.createdBy = data.createdBy || null;      // 创建人（销售）
    this.updatedBy = data.updatedBy || null;      // 更新人
  }
}

/**
 * 档期状态变更历史记录
 */
class ScheduleHistory {
  constructor(data) {
    this.id = data.id || null;
    this.scheduleId = data.scheduleId;            // 档期ID
    this.fromStatus = data.fromStatus;            // 变更前状态
    this.toStatus = data.toStatus;                // 变更后状态
    this.reason = data.reason || '';              // 变更原因
    this.operator = data.operator || null;        // 操作人
    this.operatorRole = data.operatorRole || null; // 操作人角色（销售/运营/系统）
    this.createdAt = data.createdAt || new Date().toISOString();
  }
}

/**
 * 订单档期关联记录（用于查询订单关联的所有档期）
 */
class OrderScheduleRelation {
  constructor(data) {
    this.id = data.id || null;
    this.orderId = data.orderId;                  // 订单ID
    this.orderNo = data.orderNo;                  // 订单号
    this.scheduleId = data.scheduleId;            // 档期ID
    this.staffId = data.staffId;                  // 护理人员ID
    this.staffName = data.staffName;              // 护理人员姓名
    this.startDate = data.startDate;              // 服务开始日期
    this.endDate = data.endDate;                  // 服务结束日期
    this.days = data.days;                        // 服务天数
    this.status = data.status;                    // 档期状态
    this.isActive = data.isActive !== false;      // 是否有效（换人时原档期标记为无效）
    this.createdAt = data.createdAt || new Date().toISOString();
  }
}

// ==================== 统一档期数据中心 ====================

class ScheduleDataCenter {
  constructor() {
    this.schedules = new Map();           // 档期记录存储
    this.history = new Map();             // 历史记录存储
    this.staffSchedules = new Map();      // 人员档期索引
    this.orderSchedules = new Map();      // 订单档期索引（一个订单对应多个档期）
    this.orderRelations = new Map();      // 订单档期关联记录
    this.releaseLog = [];                 // 释放/删除动作日志（不再作为档期状态保留）
  }

  /**
   * 岗位/级别快照：定档、上户时写入，避免以后调级改写历史
   */
  snapshotStaff(schedule) {
    if (!schedule) return null;
    const tags = schedule.staffTags || [];
    const tag = (schedule.biz && tags.find(t => t.job === schedule.biz)) || tags[0];
    if (tag) {
      schedule.jobSnapshot = tag.job || '';
      schedule.levelSnapshot = tag.serviceLevel || '';
    }
    return schedule;
  }

  /**
   * 锁档是否超时（优先用 lockExpireAt，旧数据回退 lockTime + 24h）
   */
  isLockExpired(schedule, now = Date.now()) {
    if (!schedule || schedule.status !== ScheduleStatus.LOCKED) return false;
    const expire = schedule.lockExpireAt
      ? new Date(schedule.lockExpireAt).getTime()
      : (schedule.lockTime ? new Date(schedule.lockTime).getTime() + LOCK_HOURS * 3600 * 1000 : NaN);
    return !isNaN(expire) && now > expire;
  }

  /**
   * 扫一遍超时锁档并释放，返回释放数量
   */
  releaseExpiredLocks(operator = '系统') {
    let released = 0;
    Array.from(this.schedules.values()).forEach((sc) => {
      if (this.isLockExpired(sc)) {
        try {
          this.releaseSchedule(sc.id, ReleaseReason.LOCK_EXPIRED, operator, '锁档超时自动释放');
          released++;
        } catch (e) {}
      }
    });
    return released;
  }

  /**
   * 创建档期记录（锁档时创建）
   * 锁档时就应该有订单（创建订单或关联已有订单）
   */
  createSchedule(data) {
    const schedule = new ScheduleRecord(data);
    this.schedules.set(schedule.id, schedule);
    
    // 建立人员索引
    if (!this.staffSchedules.has(schedule.staffId)) {
      this.staffSchedules.set(schedule.staffId, []);
    }
    this.staffSchedules.get(schedule.staffId).push(schedule.id);
    
    // 如果有订单信息，建立订单关联
    if (schedule.orderId) {
      this.addOrderRelation(schedule);
    }
    
    // 记录历史
    this.addHistory(schedule.id, null, schedule.status, '创建档期', data.createdBy || '系统', '销售');
    // 已进入定档及以后状态的种子记录，创建时先按当前档案拍一份岗位/级别快照
    if ([ScheduleStatus.BOOKED, ScheduleStatus.SERVING, ScheduleStatus.COMPLETED].includes(schedule.status)) {
      this.snapshotStaff(schedule);
    }
    
    return schedule;
  }

  /**
   * 添加订单档期关联
   */
  addOrderRelation(schedule) {
    const relation = new OrderScheduleRelation({
      id: Date.now(),
      orderId: schedule.orderId,
      orderNo: schedule.orderNo,
      scheduleId: schedule.id,
      staffId: schedule.staffId,
      staffName: schedule.staffName,
      startDate: schedule.startDate,
      endDate: schedule.endDate,
      days: schedule.days,
      status: schedule.status
    });
    
    if (!this.orderRelations.has(schedule.orderId)) {
      this.orderRelations.set(schedule.orderId, []);
    }
    this.orderRelations.get(schedule.orderId).push(relation);
    
    // 更新订单档期索引
    if (!this.orderSchedules.has(schedule.orderId)) {
      this.orderSchedules.set(schedule.orderId, []);
    }
    this.orderSchedules.get(schedule.orderId).push(schedule.id);
  }

  /**
   * 定档（客户付定金+签合同）。orderData 可选，用于在定档时关联/补全订单。
   */
  bookSchedule(scheduleId, orderData, operator) {
    const schedule = this.schedules.get(scheduleId);
    if (!schedule) throw new Error('档期不存在');
    if (schedule.status !== ScheduleStatus.LOCKED) throw new Error('档期状态不允许定档');

    const oldStatus = schedule.status;
    schedule.status = ScheduleStatus.BOOKED;
    schedule.bookTime = new Date().toISOString();
    schedule.updatedAt = new Date().toISOString();
    schedule.updatedBy = operator;

    // 定档时关联订单（锁档时若已关联则沿用）
    if (orderData) {
      if (orderData.orderId) schedule.orderId = orderData.orderId;
      if (orderData.orderNo) schedule.orderNo = orderData.orderNo;
      if (orderData.customer) schedule.customer = orderData.customer;
      if (orderData.customerId) schedule.customerId = orderData.customerId;
      if (orderData.biz) schedule.biz = orderData.biz;
      if (schedule.orderId && !this.orderRelations.has(schedule.orderId)) {
        this.addOrderRelation(schedule);
      }
    }
    this.snapshotStaff(schedule);

    // 更新订单关联状态
    this.updateOrderRelationStatus(schedule.orderId, schedule.id, ScheduleStatus.BOOKED);

    this.addHistory(scheduleId, oldStatus, ScheduleStatus.BOOKED, '客户付定金+签合同', operator, '运营');

    return schedule;
  }

  /**
   * 开始服务（上户）
   */
  startService(scheduleId, operator) {
    const schedule = this.schedules.get(scheduleId);
    if (!schedule) throw new Error('档期不存在');
    if (schedule.status !== ScheduleStatus.BOOKED) throw new Error('档期状态不允许开始服务');
    
    const oldStatus = schedule.status;
    schedule.status = ScheduleStatus.SERVING;
    schedule.startServiceTime = new Date().toISOString();
    schedule.updatedAt = new Date().toISOString();
    schedule.updatedBy = operator;
    
    // 更新订单关联状态
    this.updateOrderRelationStatus(schedule.orderId, schedule.id, ScheduleStatus.SERVING);
    this.snapshotStaff(schedule);
    
    this.addHistory(scheduleId, oldStatus, ScheduleStatus.SERVING, '护理人员上户', operator, '运营');
    
    return schedule;
  }

  /**
   * 完成服务
   */
  completeService(scheduleId, operator) {
    const schedule = this.schedules.get(scheduleId);
    if (!schedule) throw new Error('档期不存在');
    if (schedule.status !== ScheduleStatus.SERVING) throw new Error('档期状态不允许完成');
    
    const oldStatus = schedule.status;
    schedule.status = ScheduleStatus.COMPLETED;
    schedule.completeTime = new Date().toISOString();
    schedule.updatedAt = new Date().toISOString();
    schedule.updatedBy = operator;
    
    // 更新订单关联状态（终态不再算有效档期）
    this.updateOrderRelationStatus(schedule.orderId, schedule.id, ScheduleStatus.COMPLETED, false);
    
    this.addHistory(scheduleId, oldStatus, ScheduleStatus.COMPLETED, '服务完成', operator, '系统');
    
    return schedule;
  }

  /**
   * 释放档期 = 删除档期记录（释放后不再保留「已释放」状态）
   * 动作写入 releaseLog，便于追溯；日历、订单关联与人员索引同步移除。
   */
  releaseSchedule(scheduleId, reason, operator, note = '') {
    const schedule = this.schedules.get(scheduleId);
    if (!schedule) throw new Error('档期不存在');
    if (schedule.status === ScheduleStatus.COMPLETED) {
      throw new Error('已完成的档期是服务历史，不能删除');
    }
    
    const entry = {
      scheduleId: schedule.id,
      staffId: schedule.staffId,
      staffName: schedule.staffName,
      orderNo: schedule.orderNo,
      startDate: schedule.startDate,
      endDate: schedule.endDate,
      days: schedule.days,
      fromStatus: schedule.status,
      reason: normalizeReleaseReason(reason),
      note: note || '',
      operator: operator || null,
      at: new Date().toISOString()
    };
    this.releaseLog.push(entry);
    
    // 从各索引中删除
    this.schedules.delete(scheduleId);
    const staffIds = this.staffSchedules.get(schedule.staffId) || [];
    const restStaff = staffIds.filter(id => id !== scheduleId);
    if (restStaff.length) this.staffSchedules.set(schedule.staffId, restStaff);
    else this.staffSchedules.delete(schedule.staffId);
    if (schedule.orderId) {
      const orderIds = this.orderSchedules.get(schedule.orderId) || [];
      const restOrders = orderIds.filter(id => id !== scheduleId);
      if (restOrders.length) this.orderSchedules.set(schedule.orderId, restOrders);
      else this.orderSchedules.delete(schedule.orderId);
      const relations = this.orderRelations.get(schedule.orderId) || [];
      const restRelations = relations.filter(r => r.scheduleId !== scheduleId);
      if (restRelations.length) this.orderRelations.set(schedule.orderId, restRelations);
      else this.orderRelations.delete(schedule.orderId);
    }
    
    // 历史表保留一条删除记录，仅供内部追溯，不再出现在档期状态里
    this.addHistory(scheduleId, schedule.status, 'deleted', `释放并删除：${releaseReasonText(entry.reason)}` + (note ? `（${note}）` : ''), operator, '系统');
    
    return entry;
  }

  /**
   * 释放动作日志（按订单查）
   */
  getReleaseLog(orderNo) {
    return orderNo ? this.releaseLog.filter(x => x.orderNo === orderNo) : this.releaseLog.slice();
  }

  /**
   * 更新订单关联状态
   */
  updateOrderRelationStatus(orderId, scheduleId, status, isActive = true) {
    const relations = this.orderRelations.get(orderId);
    if (relations) {
      const relation = relations.find(r => r.scheduleId === scheduleId);
      if (relation) {
        relation.status = status;
        relation.isActive = isActive;
      }
    }
  }

  /**
   * 换人（一个订单占用多个护理人员的多个档期）
   * 例如：26天订单，A护理人员服务前10天，B护理人员服务后16天
   */
  changeStaff(orderId, oldScheduleId, newScheduleData, operator) {
    // 释放原档期
    const oldSchedule = this.schedules.get(oldScheduleId);
    if (oldSchedule) {
      this.releaseSchedule(oldScheduleId, ReleaseReason.STAFF_CHANGE, operator, '原护理人员：' + oldSchedule.staffName);
    }
    
    // 创建新档期（旧段已释放删除，换人原因记在 releaseLog）
    const newSchedule = this.createSchedule({
      ...newScheduleData,
      orderId: orderId,
      orderNo: oldSchedule?.orderNo,
      customerId: oldSchedule?.customerId,
      customer: oldSchedule?.customer,
      customerPhone: oldSchedule?.customerPhone,
      biz: newScheduleData.biz || oldSchedule?.biz,
      status: ScheduleStatus.BOOKED,
      createdBy: operator
    });
    this.snapshotStaff(newSchedule);
    
    return newSchedule;
  }

  /**
   * 添加历史记录
   */
  addHistory(scheduleId, fromStatus, toStatus, reason, operator, operatorRole) {
    const history = new ScheduleHistory({
      id: Date.now(),
      scheduleId,
      fromStatus,
      toStatus,
      reason,
      operator,
      operatorRole
    });
    
    if (!this.history.has(scheduleId)) {
      this.history.set(scheduleId, []);
    }
    this.history.get(scheduleId).push(history);
  }

  /**
   * 获取档期历史
   */
  getScheduleHistory(scheduleId) {
    return this.history.get(scheduleId) || [];
  }

  /**
   * 获取人员的所有档期
   */
  getStaffSchedules(staffId) {
    const scheduleIds = this.staffSchedules.get(staffId) || [];
    return scheduleIds.map(id => this.schedules.get(id)).filter(Boolean);
  }

  /**
   * 获取订单关联的所有档期
   */
  getOrderSchedules(orderId) {
    const scheduleIds = this.orderSchedules.get(orderId) || [];
    return scheduleIds.map(id => this.schedules.get(id)).filter(Boolean);
  }

  /**
   * 获取订单关联的所有档期（含关联记录）
   */
  getOrderScheduleRelations(orderId) {
    return this.orderRelations.get(orderId) || [];
  }

  /**
   * 获取订单当前有效的档期
   */
  getOrderActiveSchedules(orderId) {
    const relations = this.orderRelations.get(orderId) || [];
    return relations.filter(r => r.isActive);
  }

  /**
   * 检查档期冲突
   */
  checkConflict(staffId, startDate, endDate, excludeScheduleId = null) {
    const staffSchedules = this.getStaffSchedules(staffId);
    
    return staffSchedules.some(schedule => {
      if (schedule.id === excludeScheduleId) return false;
      if (schedule.status === ScheduleStatus.COMPLETED) return false;
      
      // 检查日期重叠
      return !(endDate < schedule.startDate || startDate > schedule.endDate);
    });
  }
}

// ==================== 导出 ====================

window.ScheduleDataCenter = ScheduleDataCenter;
window.ScheduleStatus = ScheduleStatus;
window.LOCK_HOURS = LOCK_HOURS;
window.ReleaseReason = ReleaseReason;
window.ReleaseReasonText = ReleaseReasonText;
window.normalizeReleaseReason = normalizeReleaseReason;
window.releaseReasonText = releaseReasonText;
