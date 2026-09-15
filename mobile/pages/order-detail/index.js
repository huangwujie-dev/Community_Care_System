Page({
  data: {
    orderDetail: {
      id: '',
      orderNo: '20260908153000001',
      status: 'pending',
      statusIcon: '\u23F3',
      statusLabel: '待服务',
      statusDesc: '您的订单已提交，请等待服务人员确认',
      serviceName: '助餐服务',
      provider: '乐享养老服务有限公司',
      staffName: '张师傅',
      appointmentTime: '2026-09-10 11:30',
      address: '朝阳区光华路 12 号院 3 号楼 2 单元 501',
      serviceFee: '25.00',
      discount: '0.00',
      totalAmount: '25.00',
      createTime: '2026-09-08 15:30'
    }
  },

  onLoad(options) {
    const id = options.id || '1001';
    this.loadOrderDetail(id);
  },

  loadOrderDetail(id) {
    // 模拟不同订单数据
    const mockData = {
      '1001': {
        id: '1001',
        orderNo: '20260908153000001',
        status: 'pending',
        statusIcon: '\u23F3',
        statusLabel: '待服务',
        statusDesc: '您的订单已提交，请等待服务人员确认',
        serviceName: '助餐服务',
        provider: '乐享养老服务有限公司',
        staffName: '张师傅',
        appointmentTime: '2026-09-10 11:30',
        address: '朝阳区光华路 12 号院 3 号楼 2 单元 501',
        serviceFee: '25.00',
        discount: '0.00',
        totalAmount: '25.00',
        createTime: '2026-09-08 15:30'
      },
      '1002': {
        id: '1002',
        orderNo: '20260907102000002',
        status: 'ongoing',
        statusIcon: '\uD83D\uDE4C',
        statusLabel: '进行中',
        statusDesc: '服务人员已到达，正在进行服务',
        serviceName: '康复理疗',
        provider: '康健医疗服务中心',
        staffName: '李医生',
        appointmentTime: '2026-09-08 14:00',
        address: '海淀区中关村南大街 5 号院 1 号楼',
        serviceFee: '128.00',
        discount: '10.00',
        totalAmount: '118.00',
        createTime: '2026-09-07 10:20'
      },
      '1003': {
        id: '1003',
        orderNo: '20260905143000003',
        status: 'done',
        statusIcon: '\u2705',
        statusLabel: '已完成',
        statusDesc: '服务已完成，感谢您的使用',
        serviceName: '居家保洁',
        provider: '净美家政服务有限公司',
        staffName: '王阿姨',
        appointmentTime: '2026-09-06 09:00',
        address: '东城区东直门外大街 38 号院 6 号楼',
        serviceFee: '88.00',
        discount: '0.00',
        totalAmount: '88.00',
        createTime: '2026-09-05 14:30'
      },
      '1004': {
        id: '1004',
        orderNo: '20260904083000004',
        status: 'cancelled',
        statusIcon: '\u274C',
        statusLabel: '已取消',
        statusDesc: '该订单已被取消',
        serviceName: '陪同就医',
        provider: '安护陪诊服务有限公司',
        staffName: '刘护工',
        appointmentTime: '2026-09-05 08:30',
        address: '西城区金融街 7 号院',
        serviceFee: '50.00',
        discount: '0.00',
        totalAmount: '50.00',
        createTime: '2026-09-04 08:30'
      },
      '1005': {
        id: '1005',
        orderNo: '20260902160000005',
        status: 'done',
        statusIcon: '\u2705',
        statusLabel: '已完成',
        statusDesc: '服务已完成，感谢您的使用',
        serviceName: '助浴服务',
        provider: '乐享养老服务有限公司',
        staffName: '赵师傅',
        appointmentTime: '2026-09-03 15:00',
        address: '丰台区方庄路 20 号院 3 号楼',
        serviceFee: '60.00',
        discount: '5.00',
        totalAmount: '55.00',
        createTime: '2026-09-02 16:00'
      }
    };

    const detail = mockData[id] || mockData['1001'];
    this.setData({ orderDetail: detail });
  },

  goBack() {
    wx.navigateBack();
  },

  cancelOrder() {
    wx.showModal({
      title: '提示',
      content: '确定要取消该订单吗？',
      success: (res) => {
        if (res.confirm) {
          wx.showToast({
            title: '订单已取消',
            icon: 'success'
          });
          // 更新状态
          this.setData({
            'orderDetail.status': 'cancelled',
            'orderDetail.statusIcon': '\u274C',
            'orderDetail.statusLabel': '已取消',
            'orderDetail.statusDesc': '该订单已被取消'
          });
        }
      }
    });
  },

  confirmDone() {
    wx.showModal({
      title: '提示',
      content: '确认服务已完成？',
      success: (res) => {
        if (res.confirm) {
          wx.showToast({
            title: '已确认完成',
            icon: 'success'
          });
          this.setData({
            'orderDetail.status': 'done',
            'orderDetail.statusIcon': '\u2705',
            'orderDetail.statusLabel': '已完成',
            'orderDetail.statusDesc': '服务已完成，感谢您的使用'
          });
        }
      }
    });
  },

  goReview() {
    wx.showToast({
      title: '跳转评价页面',
      icon: 'none'
    });
  }
});