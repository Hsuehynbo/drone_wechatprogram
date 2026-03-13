const cloudFunc = require('../../utils/cloud-func.js');

Page({
  data: {
    noFlyZones: [],
    showDialog: false,
    formData: {
      name: '',
      latitude: '',
      longitude: '',
      radius: 500
    }
  },

  onLoad() {
    this.loadNoFlyZones();
  },

  // 加载禁飞区域列表
  loadNoFlyZones() {
    wx.showLoading({ title: '加载中...' });
    cloudFunc.getNoFlyZones({}).then(res => {
      wx.hideLoading();
      if (res.code === 0) {
        this.setData({ noFlyZones: res.data || [] });
      }
    }).catch(err => {
      wx.hideLoading();
      console.error('加载失败：', err);
    });
  },

  // 打开地图选择中心点
  chooseCenterPoint() {
    wx.chooseLocation({
      success: (res) => {
        this.setData({
          'formData.latitude': res.latitude,
          'formData.longitude': res.longitude
        });
      }
    });
  },

  // 打开添加对话框
  showAddDialog() {
    this.setData({
      showDialog: true,
      formData: {
        name: '',
        latitude: '',
        longitude: '',
        radius: 500
      }
    });
  },

  // 关闭对话框
  hideDialog() {
    this.setData({ showDialog: false });
  },

  // 输入框变化
  onInputChange(e) {
    const { field } = e.currentTarget.dataset;
    this.setData({
      [`formData.${field}`]: e.detail.value
    });
  },

  // 添加禁飞区域
  addNoFlyZone() {
    const { formData } = this.data;

    if (!formData.name || !formData.latitude || !formData.longitude || !formData.radius) {
      wx.showToast({ title: '请填写完整信息', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '添加中...' });
    cloudFunc.addNoFlyZone(formData).then(res => {
      wx.hideLoading();
      if (res.code === 0) {
        wx.showToast({ title: '添加成功', icon: 'success' });
        this.hideDialog();
        this.loadNoFlyZones();
      } else {
        wx.showToast({ title: res.msg || '添加失败', icon: 'none' });
      }
    }).catch(err => {
      wx.hideLoading();
      console.error('添加失败：', err);
    });
  },

  // 删除禁飞区域
  deleteNoFlyZone(e) {
    const id = e.currentTarget.dataset.id;

    wx.showModal({
      title: '确认删除',
      content: '确定要删除该禁飞区域吗？',
      success: (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '删除中...' });
          cloudFunc.deleteNoFlyZone({ id }).then(res => {
            wx.hideLoading();
            if (res.code === 0) {
              wx.showToast({ title: '删除成功', icon: 'success' });
              this.loadNoFlyZones();
            } else {
              wx.showToast({ title: res.msg || '删除失败', icon: 'none' });
            }
          }).catch(err => {
            wx.hideLoading();
            console.error('删除失败：', err);
          });
        }
      }
    });
  }
});
