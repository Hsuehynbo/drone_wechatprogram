// 引入配置文件
const config = require('../../config/config.js');
const cloudFunc = require('../../utils/cloud-func.js');

Page({
  data: {
    detail: {},
    loading: true,
    refreshing: false
  },

  onLoad(options) {
    this.reportId = options.id;
    const id = options.id;
    if (id) {
      this.getDetail(id);
    }
  },

  // 下拉刷新
  onRefresh() {
    this.setData({ refreshing: true });
    this.getDetail(this.reportId);
    setTimeout(() => {
      this.setData({ refreshing: false });
    }, 1000);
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

  // 查看地图位置
  viewMapLocation() {
    const { detail } = this.data;
    console.log('查看地图位置，detail数据：', detail);
    console.log('经纬度：', detail.flight_latitude, detail.flight_longitude);

    if (detail.flight_latitude && detail.flight_longitude) {
      wx.openLocation({
        latitude: parseFloat(detail.flight_latitude),
        longitude: parseFloat(detail.flight_longitude),
        name: '起飞位置',
        address: detail.flight_address || '起飞位置',
        scale: 18
      });
    } else {
      wx.showToast({
        title: '暂无位置信息',
        icon: 'none'
      });
    }
  },

  getDetail(id) {
    cloudFunc.getFlightReportDetail({ id: id }).then(res => {
      if (res.code === 0) {
        const detail = res.data;
        detail.flight_date_formatted = this.formatTime(detail.flight_date);
        detail.flight_start_time_formatted = this.formatTime(detail.flight_start_time);
        detail.flight_end_time_formatted = this.formatTime(detail.flight_end_time);
        detail.create_time_formatted = this.formatTime(detail.create_time);
        detail.approval_time_formatted = detail.approval_time ? this.formatTime(detail.approval_time) : '';
        this.setData({ detail });
      } else {
        wx.showToast({ title: '获取详情失败', icon: 'none' });
      }
    }).catch(err => {
      wx.showToast({ title: '网络错误', icon: 'none' });
      console.error('获取详情失败：', err);
    }).finally(() => {
      this.setData({ loading: false });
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
