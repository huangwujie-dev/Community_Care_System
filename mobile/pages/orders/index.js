Page({
  data: {
    activeTab: 'all',
    tabs: [
      { label: '全部', value: 'all' },
      { label: '待服务', value: 'pending' },
      { label: '进行中', value: 'ongoing' },
      { label: '已完成', value: 'done' },
      { label: '已取消', value: 'cancelled' }
    ],
    orders: [
      {
        id: '1001',
        serviceName: '助餐服务',
        status: 'pending',
        statusLabel: '待服务',
        appointmentTime: '2026-09-10 11:30',
        address: '朝阳区光华路 12 号院 3 号楼',
        amount: '25.00'
      },
      {
        id: '1002',
        serviceName: '康复理疗',
        status: 'ongoing',
        statusLabel: '进行中',
        appointmentTime: '2026-09-08 14:00',
        address: '海淀区中关村南大街 5 号',
        amount: '128.00'
      },
      {
        id: '1003',
        serviceName: '居家保洁',
        status: 'done',
        statusLabel: '已完成',
        appointmentTime: '2026-09-06 09:00',
        address: '东城区东直门外大街 38 号',
        amount: '88.00'
      },
      {
        id: '1004',
        serviceName: '陪同就医',
        status: 'cancelled',
        statusLabel: '已取消',
        appointmentTime: '2026-09-05 08:30',
        address: '西城区金融街 7 号院',
        amount: '50.00'
      },
      {
        id: '1005',
        serviceName: '助浴服务',
        status: 'done',
        statusLabel: '已完成',
        appointmentTime: '2026-09-03 15:00',
        address: '丰台区方庄路 20 号',
        amount: '60.00'
      }
    ],
    filteredOrders: []
  },

  onLoad() {
    this.filterOrders();
  },

  switchTab(e) {
    const value = e.currentTarget.dataset.value;
    this.setData({ activeTab: value }, () => {
      this.filterOrders();
    });
  },

  filterOrders() {
    const { activeTab, orders } = this.data;
    let filtered = orders;
    if (activeTab !== 'all') {
      filtered = orders.filter(item => item.status === activeTab);
    }
    this.setData({ filteredOrders: filtered });
  },

  goBack() {
    wx.navigateBack();
  },

  goDetail(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: '/pages/order-detail/index?id=' + id
    });
  }
});