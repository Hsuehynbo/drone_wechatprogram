// 引入配置文件
const config = require('../../config/config.js');
const cloudFunc = require('../../utils/cloud-func.js');

Page({
  data: {
    loading: true, // 加载状态
    detail: {}, // 存储数据库拉取的详情数据
    refreshing: false
  },

  onLoad(options) {
    // 1. 获取从"我的报备"页面传递的报备ID
    const reportId = options.id;
    this.reportId = reportId;
    if (!reportId) {
      this.setData({ loading: false });
      wx.showToast({ title: '缺少报备ID', icon: 'none' });
      return;
    }

    // 2. 调用后端接口，从本地数据库拉取详情数据
    this.getReportDetailFromDB(reportId);
  },

  // 下拉刷新
  onRefresh() {
    this.setData({ refreshing: true });
    this.getReportDetailFromDB(this.reportId);
    setTimeout(() => {
      this.setData({ refreshing: false });
    }, 1000);
  },

  // ========== 核心方法：从本地数据库拉取报备详情 ==========
  getReportDetailFromDB(reportId) {
    console.log('获取详情，ID:', reportId);
    cloudFunc.getReportDetail({ id: reportId }).then(res => {
      console.log('详情接口返回:', res);
      this.setData({ loading: false });
      if (res.code === 0) {
        const detail = res.data;
        console.log('详情数据:', detail);
        detail.create_time_formatted = this.formatTime(detail.create_time);
        detail.approval_time_formatted = detail.approval_time ? this.formatTime(detail.approval_time) : '';
        this.setData({ detail: detail });
      } else {
        console.error('获取详情失败:', res.msg);
        wx.showToast({ title: res.msg, icon: 'none' });
      }
    }).catch(err => {
      this.setData({ loading: false });
      wx.showToast({ title: '网络错误，无法获取数据', icon: 'none' });
      console.error('数据库请求失败：', err);
    });
  },

  // 格式化时间（优化显示）
  formatTime(timeStr) {
    if (!timeStr) return '';
    const date = new Date(timeStr);
    return `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')} ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
  },

  // 预览图片（点击图片放大）
  previewImg(e) {
    const src = e.currentTarget.dataset.src;
    wx.previewImage({
      urls: [src], // 要预览的图片地址
      current: src // 当前显示的图片地址
    });
  },

  // 返回上一页
  navigateBack() {
    wx.navigateBack();
  }
});