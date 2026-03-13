// 引入配置文件
const config = require('../../config/config.js');
const cloudFunc = require('../../utils/cloud-func.js');

Page({
  data: {
    adminInfo: null,
    isLoggedIn: false,
    activeTab: 0,
    tabs: ['待审批', '已通过', '已拒绝', '审批历史'],
    droneList: [],
    flightList: [],
    historyList: [],
    currentType: 'drone',
    page: 1,
    pageSize: 20,
    hasMore: true,
    loading: false,
    showTownSelector: false,
    selectedTownIndex: -1,
    townSelectorList: [],
    refreshing: false,
    townList: [
      { id: 1, town_name: '浮云街道' },
      { id: 2, town_name: '元和街道' },
      { id: 3, town_name: '白龙山街道' },
      { id: 4, town_name: '凤凰山街道' },
      { id: 5, town_name: '安溪畲族乡' },
      { id: 6, town_name: '雾溪畲族乡' },
      { id: 7, town_name: '紧水滩镇' },
      { id: 8, town_name: '石塘镇' },
      { id: 9, town_name: '崇头镇' },
      { id: 10, town_name: '赤石乡' }
    ]
  },

  // 格式化时间
  formatTime(timeStr) {
    if (!timeStr) return '';
    const date = new Date(timeStr);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}`;
  },

  onLoad() {
    const adminInfo = wx.getStorageSync('adminInfo');
    if (adminInfo) {
      // 将town_id转换为town对象列表
      const managedTownsList = (adminInfo.managedTowns || []).map(townId => {
        return this.data.townList.find(t => t.id === townId) || { id: townId, town_name: '未知乡镇' };
      });

      // 构建含"全部"选项的乡镇选择器列表
      const townSelectorList = [{ id: -1, town_name: '全部' }].concat(managedTownsList);

      this.setData({
        adminInfo: {
          ...adminInfo,
          managedTowns: managedTownsList
        },
        townSelectorList: townSelectorList,
        isLoggedIn: true,
        selectedTownIndex: -1
      });
      this.loadStatistics();
      this.loadPendingDrones();
    } else {
      wx.redirectTo({
        url: '/pages/login/login'
      });
    }
  },

  switchType(e) {
    const type = e.currentTarget.dataset.type;
    this.setData({
      currentType: type,
      activeTab: 0,
      page: 1,
      hasMore: true
    });

    if (type === 'drone') {
      this.loadPendingDrones();
    } else if (type === 'flight') {
      this.loadFlightReports();
    } else if (type === 'history') {
      this.loadApprovalHistory();
    }
  },

  switchTab(e) {
    const index = e.detail.index;
    this.setData({
      activeTab: index,
      page: 1,
      hasMore: true
    });

    if (this.data.activeTab === 3) {
      this.loadApprovalHistory();
    } else {
      this.loadDronesByStatus(index);
    }
  },

  onTownChange(e) {
    // picker 第0项是"全部"，实际乡镇从第1项开始，故减1后 -1 表示全部
    const pickerIndex = parseInt(e.detail.value);
    this.setData({
      selectedTownIndex: pickerIndex - 1,
      page: 1
    });

    if (this.data.currentType === 'drone') {
      this.loadDronesByStatus(this.data.activeTab);
    } else if (this.data.currentType === 'flight') {
      this.loadFlightsByStatus(this.data.activeTab);
    }
  },

  loadStatistics() {
    const { adminInfo, selectedTownIndex } = this.data;
    let townIds = [];

    if (adminInfo.roleType === 2 && selectedTownIndex >= 0) {
      townIds = [adminInfo.managedTowns[selectedTownIndex].id];
    } else if (adminInfo.roleType === 2) {
      townIds = adminInfo.managedTowns.map(t => t.id);
    }

    cloudFunc.getStatistics({
      adminId: adminInfo.adminId,
      roleType: adminInfo.roleType,
      townIds: townIds
    }).then(res => {
      if (res.code === 0) {
        console.log('统计数据：', res.data);
      }
    }).catch(err => {
      console.error('获取统计数据失败：', err);
    });
  },

  loadPendingDrones() {
    const { adminInfo, selectedTownIndex } = this.data;
    let townIds = [];

    if (adminInfo.roleType === 2 && selectedTownIndex >= 0) {
      townIds = [adminInfo.managedTowns[selectedTownIndex].id];
    } else if (adminInfo.roleType === 2) {
      townIds = adminInfo.managedTowns.map(t => t.id);
    }

    this.setData({ loading: true });
    cloudFunc.getPendingDrones({
      adminId: adminInfo.adminId,
      roleType: adminInfo.roleType,
      townIds: townIds
    }).then(res => {
      if (res.code === 0) {
        this.setData({ droneList: res.data });
      }
    }).catch(err => {
      console.error('加载失败：', err);
    }).finally(() => {
      this.setData({ loading: false });
    });
  },

  loadDronesByStatus(status) {
    const { adminInfo, selectedTownIndex, page, pageSize } = this.data;
    let townIds = [];

    if (adminInfo.roleType === 2 && selectedTownIndex >= 0) {
      townIds = [adminInfo.managedTowns[selectedTownIndex].id];
    } else if (adminInfo.roleType === 2) {
      townIds = adminInfo.managedTowns.map(t => t.id);
    }

    this.setData({ loading: true });
    cloudFunc.getAllDrones({
      page: page,
      pageSize: pageSize,
      status: status,
      adminId: adminInfo.adminId,
      roleType: adminInfo.roleType,
      townIds: townIds
    }).then(res => {
      if (res.code === 0) {
        this.setData({
          droneList: res.data.list,
          hasMore: res.data.list.length >= pageSize
        });
      }
    }).catch(err => {
      console.error('加载失败：', err);
    }).finally(() => {
      this.setData({ loading: false });
    });
  },

  loadApprovalHistory() {
    const { adminInfo, selectedTownIndex, page, pageSize } = this.data;
    let townIds = [];

    if (adminInfo.roleType === 2 && selectedTownIndex >= 0) {
      townIds = [adminInfo.managedTowns[selectedTownIndex].id];
    } else if (adminInfo.roleType === 2) {
      townIds = adminInfo.managedTowns.map(t => t.id);
    }

    this.setData({ loading: true });
    cloudFunc.getApprovalHistory({
      adminId: adminInfo.adminId,
      roleType: adminInfo.roleType,
      townIds: townIds,
      page: page,
      pageSize: pageSize
    }).then(res => {
      if (res.code === 0) {
        // 格式化时间
        const list = res.data.list.map(item => ({
          ...item,
          create_time_formatted: this.formatTime(item.create_time)
        }));
        this.setData({
          historyList: list,
          hasMore: list.length >= pageSize
        });
      }
    }).catch(err => {
      console.error('加载失败：', err);
    }).finally(() => {
      this.setData({ loading: false });
    });
  },

  handleApprove(e) {
    const { type, id } = e.currentTarget.dataset;
    this.showApproveModal(type, id);
  },

  showApproveModal(type, id) {
    wx.showModal({
      title: '审批通过',
      editable: true,
      placeholderText: '请输入审批备注（选填）',
      success: (res) => {
        if (res.confirm) {
          this.approveItem(type, id, 'approve', res.content || '');
        }
      }
    });
  },

  handleReject(e) {
    const { type, id } = e.currentTarget.dataset;
    wx.showModal({
      title: '拒绝申请',
      editable: true,
      placeholderText: '请输入拒绝原因',
      success: (res) => {
        if (res.confirm && res.content) {
          this.approveItem(type, id, 'reject', res.content);
        } else if (res.confirm && !res.content) {
          wx.showToast({ title: '请输入拒绝原因', icon: 'none' });
        }
      }
    });
  },

  approveItem(type, id, action, remark) {
    cloudFunc.approveDrone({
      id: id,
      adminId: this.data.adminInfo.adminId,
      adminName: this.data.adminInfo.realName,
      action: action,
      remark: remark
    }).then(res => {
      if (res.code === 0) {
        wx.showToast({ title: res.msg, icon: 'success' });
        this.refreshCurrentList();
      } else {
        wx.showToast({ title: res.msg || '操作失败', icon: 'none' });
      }
    }).catch(err => {
      console.error('操作失败：', err);
      wx.showToast({ title: '操作失败', icon: 'none' });
    });
  },

  loadFlightsByStatus(status) {
    const { adminInfo, selectedTownIndex, page, pageSize } = this.data;
    let townIds = [];

    if (adminInfo.roleType === 2 && selectedTownIndex >= 0) {
      townIds = [adminInfo.managedTowns[selectedTownIndex].id];
    } else if (adminInfo.roleType === 2) {
      townIds = adminInfo.managedTowns.map(t => t.id);
    }

    this.setData({ loading: true });
    cloudFunc.getAllFlightReports({
      page: page,
      pageSize: pageSize,
      status: status,
      adminId: adminInfo.adminId,
      roleType: adminInfo.roleType,
      townIds: townIds
    }).then(res => {
      if (res.code === 0) {
        this.setData({
          flightList: res.data.list,
          hasMore: res.data.list.length >= pageSize
        });
      }
    }).catch(err => {
      console.error('加载失败：', err);
    }).finally(() => {
      this.setData({ loading: false });
    });
  },

  refreshCurrentList() {
    const { activeTab, currentType } = this.data;
    if (activeTab === 3) {
      this.loadApprovalHistory();
    } else if (currentType === 'drone') {
      this.loadDronesByStatus(activeTab);
    } else if (currentType === 'flight') {
      this.loadFlightsByStatus(activeTab);
    }
  },

  loadFlightReports() {
    const { adminInfo, selectedTownIndex, page, pageSize } = this.data;
    let townIds = [];

    if (adminInfo.roleType === 2 && selectedTownIndex >= 0) {
      townIds = [adminInfo.managedTowns[selectedTownIndex].id];
    } else if (adminInfo.roleType === 2) {
      townIds = adminInfo.managedTowns.map(t => t.id);
    }

    this.setData({ loading: true });
    cloudFunc.getFlightReportsByAdmin({
      adminId: adminInfo.adminId,
      roleType: adminInfo.roleType,
      townIds: townIds,
      page: page,
      pageSize: pageSize
    }).then(res => {
      if (res.code === 0) {
        this.setData({
          flightList: res.data.list || [],
          hasMore: res.data.list.length >= pageSize
        });
      }
    }).catch(err => {
      console.error('加载失败：', err);
      wx.showToast({ title: '加载失败', icon: 'none' });
    }).finally(() => {
      this.setData({ loading: false });
    });
  },

  viewDetail(e) {
    const { type, id } = e.currentTarget.dataset;
    const url = type === 'flight' ? `/pages/flightReportDetail/flightReportDetail?id=${id}` : `/pages/reportDetail/reportDetail?id=${id}`;
    wx.navigateTo({
      url: url
    });
  },

  viewHistoryDetail(e) {
    const { type, id } = e.currentTarget.dataset;
    const url = type === 'flight' ? `/pages/flightReportDetail/flightReportDetail?id=${id}` : `/pages/reportDetail/reportDetail?id=${id}`;
    wx.navigateTo({
      url: url
    });
  },

  // 查看地图位置
  viewMap(e) {
    const item = e.currentTarget.dataset.item;
    if (!item.flight_latitude || !item.flight_longitude) {
      wx.showToast({
        title: '位置信息不完整',
        icon: 'none'
      });
      return;
    }

    const latitude = parseFloat(item.flight_latitude);
    const longitude = parseFloat(item.flight_longitude);
    
    // 使用微信内置地图查看位置
    wx.openLocation({
      latitude: latitude,
      longitude: longitude,
      name: item.flight_address || '飞行位置',
      address: item.flight_address || '飞行起飞位置',
      scale: 18
    });
  },

  gotoManageAdmin() {
    if (this.data.adminInfo.roleType === 1) {
      wx.navigateTo({
        url: '/pages/manageAdmin/manageAdmin'
      });
    } else {
      wx.showToast({ title: '只有超级管理员可以访问', icon: 'none' });
    }
  },

  gotoNoFlyZone() {
    if (this.data.adminInfo.roleType === 1) {
      wx.navigateTo({
        url: '/pages/noFlyZone/noFlyZone'
      });
    } else {
      wx.showToast({ title: '只有超级管理员可以访问', icon: 'none' });
    }
  },

  // 下拉刷新
  onRefresh() {
    this.setData({ refreshing: true });
    this.refreshCurrentList();
    setTimeout(() => {
      this.setData({ refreshing: false });
    }, 1000);
  },

  // 查看地图位置
  viewMap(e) {
    const item = e.currentTarget.dataset.item;
    if (item.flight_latitude && item.flight_longitude) {
      wx.openLocation({
        latitude: parseFloat(item.flight_latitude),
        longitude: parseFloat(item.flight_longitude),
        name: '起飞位置',
        address: item.flight_address,
        scale: 18
      });
    } else {
      wx.showToast({
        title: '暂无位置信息',
        icon: 'none'
      });
    }
  }
});
