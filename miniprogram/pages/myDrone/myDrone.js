// 引入配置文件
const config = require('../../config/config.js');
const cloudFunc = require('../../utils/cloud-func.js');

Page({
  data: {
    droneList: [],
    loading: false
  },

  onLoad() {
    const userInfo = wx.getStorageSync('userInfo');
    if (userInfo && userInfo.userId) {
      this.getMyDroneList(userInfo.userId);
    } else {
      this.setData({ droneList: [] });
    }
  },

  onShow() {
    const userInfo = wx.getStorageSync('userInfo');
    if (userInfo && userInfo.userId) {
      this.getMyDroneList(userInfo.userId);
    }
  },

  getMyDroneList(userId) {
    this.setData({ loading: true });
    cloudFunc.getMyDrones({ user_id: userId }).then(res => {
      if (res.code === 0) {
        this.setData({ droneList: res.data });
      } else {
        wx.showToast({ title: '获取列表失败', icon: 'none' });
      }
    }).catch(() => {
      wx.showToast({ title: '网络错误', icon: 'none' });
    }).finally(() => {
      this.setData({ loading: false });
    });
  },

  gotoRegister() {
    wx.navigateTo({ url: '/pages/register/register' });
  },

  editItem(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: `/pages/register/register?id=${id}` });
  },

  viewDetail(e) {
    const item = e.currentTarget.dataset.item;
    wx.navigateTo({
      url: `/pages/reportDetail/reportDetail?id=${item.id}`
    });
  },

  getStatusText(status) {
    switch(status) {
      case 0: return '待审批';
      case 1: return '已通过';
      case 2: return '已拒绝';
      default: return '未知';
    }
  },

  getStatusClass(status) {
    switch(status) {
      case 0: return 'status-pending';
      case 1: return 'status-approved';
      case 2: return 'status-rejected';
      default: return '';
    }
  }
});
