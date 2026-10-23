/**
 * 排期示例数据 - 排期表与订单详情共用
 * 锁档/档期均基于订单（§7.8），两页读同一份种子，避免时间线各写一套。
 */
window.initScheduleSampleData = function (scheduleDC) {
  const lockT = (h) => new Date(Date.now() - h * 3600 * 1000).toISOString();

  // 历史完成（服务完成订单）
  scheduleDC.createSchedule({
    id: 1, staffId: 1, staffName: '刘桂芳', staffTags: SharedData.staffTagsById(1),
    startDate: '2026-06-06', endDate: '2026-07-17', period: '2026-06-06 ~ 2026-07-17', days: 42,
    status: 'completed', orderId: 'DD20260805002', orderNo: 'DD20260805002', customer: '赵**',
    bookTime: '2026-06-02 10:00', startServiceTime: '2026-06-06 08:00', completeTime: '2026-07-17 18:00'
  });
  scheduleDC.createSchedule({
    id: 2, staffId: 2, staffName: '陈秀英', staffTags: SharedData.staffTagsById(2),
    startDate: '2026-06-28', endDate: '2026-08-08', period: '2026-06-28 ~ 2026-08-08', days: 42,
    status: 'completed', orderId: 'DD20260828011', orderNo: 'DD20260828011', customer: '李**',
    bookTime: '2026-06-25 09:00', startServiceTime: '2026-06-28 08:00', completeTime: '2026-08-08 18:00'
  });
  scheduleDC.createSchedule({
    id: 3, staffId: 3, staffName: '王春梅', staffTags: SharedData.staffTagsById(3),
    startDate: '2026-08-25', endDate: '2026-09-20', period: '2026-08-25 ~ 2026-09-20', days: 26,
    status: 'completed', orderId: 'DD20260820005', orderNo: 'DD20260820005', customer: '王**',
    bookTime: '2026-08-21 14:00', startServiceTime: '2026-08-25 08:00', completeTime: '2026-09-20 18:00'
  });

  // 服务中（分段服务演示：前 10 天陈秀英已完成 → 后 16 天刘桂芳服务中）
  scheduleDC.createSchedule({
    id: 4, staffId: 1, staffName: '刘桂芳', staffTags: SharedData.staffTagsById(1),
    startDate: '2026-09-15', endDate: '2026-09-30', period: '2026-09-15 ~ 2026-09-30', days: 16,
    status: 'serving', orderId: 'DD20260901003', orderNo: 'DD20260901003', customer: '张**',
    bookTime: '2026-09-01 10:30', startServiceTime: '2026-09-15 08:00'
  });
  scheduleDC.createSchedule({
    id: 12, staffId: 2, staffName: '陈秀英', staffTags: SharedData.staffTagsById(2),
    startDate: '2026-09-05', endDate: '2026-09-14', period: '2026-09-05 ~ 2026-09-14', days: 10,
    status: 'completed', orderId: 'DD20260901003', orderNo: 'DD20260901003', customer: '张**',
    lockTime: '2026-08-28 10:00', bookTime: '2026-09-01 10:30', startServiceTime: '2026-09-05 08:00',
    completeTime: '2026-09-14 18:00'
  });
  // 请假：不属于订单，只占人员档期
  scheduleDC.createSchedule({
    id: 13, staffId: 2, staffName: '陈秀英', staffTags: SharedData.staffTagsById(2),
    startDate: '2026-09-16', endDate: '2026-09-18', days: 3,
    status: 'leave', remark: '家中有事', createdBy: '当前运营'
  });
  scheduleDC.createSchedule({
    id: 5, staffId: 5, staffName: '赵玉兰', staffTags: SharedData.staffTagsById(5),
    startDate: '2026-09-15', endDate: '2026-10-14', period: '2026-09-15 ~ 2026-10-14', days: 30,
    status: 'serving', orderId: 'DD20260810004', orderNo: 'DD20260810004', customer: '刘**',
    bookTime: '2026-09-10 16:00', startServiceTime: '2026-09-15 08:00'
  });

  // 锁档（基于意向订单，24 小时时效内；吴十一单双锁两名护理人员演示）
  scheduleDC.createSchedule({
    id: 6, staffId: 2, staffName: '陈秀英', staffTags: SharedData.staffTagsById(2),
    startDate: '2026-09-21', endDate: '2026-10-16', period: '2026-09-21 ~ 2026-10-16', days: 26,
    status: 'locked', orderId: 'DD20260914002', orderNo: 'DD20260914002', customer: '吴**',
    lockTime: lockT(2), createdBy: '当前销售'
  });
  scheduleDC.createSchedule({
    id: 7, staffId: 6, staffName: '孙丽', staffTags: SharedData.staffTagsById(6),
    startDate: '2026-09-21', endDate: '2026-10-16', period: '2026-09-21 ~ 2026-10-16', days: 26,
    status: 'locked', orderId: 'DD20260914002', orderNo: 'DD20260914002', customer: '吴**',
    lockTime: lockT(2), createdBy: '当前销售'
  });
  scheduleDC.createSchedule({
    id: 8, staffId: 3, staffName: '王春梅', staffTags: SharedData.staffTagsById(3),
    startDate: '2026-09-21', endDate: '2026-10-18', period: '2026-09-21 ~ 2026-10-18', days: 28,
    status: 'locked', orderId: 'DD20260908003', orderNo: 'DD20260908003', customer: '陈**',
    lockTime: lockT(5), createdBy: '当前销售'
  });
  scheduleDC.createSchedule({
    id: 9, staffId: 4, staffName: '李淑华', staffTags: SharedData.staffTagsById(4),
    startDate: '2026-10-01', endDate: '2026-10-30', period: '2026-10-01 ~ 2026-10-30', days: 30,
    status: 'locked', orderId: 'DD20260912007', orderNo: 'DD20260912007', customer: '周**',
    lockTime: lockT(8), createdBy: '当前销售'
  });
  scheduleDC.createSchedule({
    id: 10, staffId: 4, staffName: '李淑华', staffTags: SharedData.staffTagsById(4),
    startDate: '2026-11-09', endDate: '2026-12-08', period: '2026-11-09 ~ 2026-12-08', days: 30,
    status: 'locked', orderId: 'DD20260916001', orderNo: 'DD20260916001', customer: '郑**',
    lockTime: lockT(10), createdBy: '当前销售'
  });

  // 定档（合同签署成功转档，待运营确认上户）
  scheduleDC.createSchedule({
    id: 11, staffId: 5, staffName: '赵玉兰', staffTags: SharedData.staffTagsById(5),
    startDate: '2026-10-15', endDate: '2026-11-13', period: '2026-10-15 ~ 2026-11-13', days: 30,
    status: 'booked', orderId: 'DD20260818006', orderNo: 'DD20260818006', customer: '孙**',
    bookTime: '2026-09-26 15:00'
  });

  // 订单业务带回档期；已定档/服务中/完成段补岗位与级别快照（锁档段等定档时再拍）
  const orders = SharedData.orders();
  scheduleDC.schedules.forEach((s) => {
    const o = orders.find(x => x.orderNo === s.orderNo);
    if (o) {
      s.biz = s.biz || o.biz;
      s.customerId = s.customerId || o.customerId;
    }
    if (['booked', 'serving', 'completed'].includes(s.status)) scheduleDC.snapshotStaff(s);
  });
};
