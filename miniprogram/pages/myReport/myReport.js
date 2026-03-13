// 引入配置文件
const config = require('../../config/config.js');
const cloudFunc = require('../../utils/cloud-func.js');

Page({
  data: {
    flightReportList: [],
    loading: false
  },

  onLoad() {
    const userInfo = wx.getStorageSync('userInfo');
    if (userInfo && userInfo.userId) {
      this.getMyFlightReportList(userInfo.userId);
    } else {
      this.setData({ flightReportList: [] });
    }
  },

  onShow() {
    const userInfo = wx.getStorageSync('userInfo');
    if (userInfo && userInfo.userId) {
      this.getMyFlightReportList(userInfo.userId);
    }
  },

  getMyFlightReportList(userId) {
    this.setData({ loading: true });
    cloudFunc.getMyFlightReports({ user_id: userId }).then(res => {
      if (res.code === 0) {
        // 格式化时间
        const formattedList = res.data.map(item => {
          return {
            ...item,
            create_time: this.formatTime(item.create_time)
          };
        });
        this.setData({ flightReportList: formattedList });
      } else {
        wx.showToast({ title: '获取列表失败', icon: 'none' });
      }
    }).catch(() => {
      wx.showToast({ title: '网络错误', icon: 'none' });
    }).finally(() => {
      this.setData({ loading: false });
    });
  },

  gotoReport() {
    wx.navigateTo({ url: '/pages/report/report' });
  },

  viewFlightDetail(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/flightReportDetail/flightReportDetail?id=${id}`
    });
  },

  formatTime(timeStr) {
    if (!timeStr) return '';
    const date = new Date(timeStr);
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}`;
  }
});