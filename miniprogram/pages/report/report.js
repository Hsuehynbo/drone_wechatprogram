// reportApply.js
const config = require('../../config/config.js');
const cloudFunc = require('../../utils/cloud-func.js');

Page({
  /**
   * 页面的初始数据
   */
  data: {
    // 审批通过的无人机列表（仅展示 approval_status=1 的数据）
    approvedDrones: [],
    selectedDroneIndex: 0, // 选中的无人机索引
    droneDisplayKey: '', // 用于picker显示的字段组合
    selectedDroneDisplay: '', // 当前选中的无人机显示文本
    // 当前选中无人机的用户信息（从选中无人机记录中获取）
    currentUserInfo: {
      name: '',
      id_card: '',
      phone: '',
      town: ''
    },
    // 飞行报备表单核心数据
    flightForm: {
      location: {
        latitude: '', // 纬度
        longitude: '', // 经度
        address: '' // 详细地址
      },
      flightDate: '', // 飞行日期（YYYY-MM-DD）
      startTime: '', // 开始时间（HH:MM）
      endTime: '', // 结束时间（HH:MM）
      flightHeight: '', // 飞行高度（米）
      remark: '' // 备注说明（选填）
    },
    // 飞行用途选项（政务平台标准分类）
    purposeList: ['个人娱乐', '农业植保', '航拍测绘', '电力巡检', '应急救援', '其他'],
    selectedPurposeIndex: 0, // 选中的用途索引
    today: '', // 今日日期（限制飞行日期不能选过去）
    isSubmitting: false // 提交状态锁（防止重复提交）
  },

  /**
   * 生命周期函数--监听页面加载
   */
  onLoad(options) {
    // 1. 初始化今日日期（格式：YYYY-MM-DD）
    const now = new Date();
    const year = now.getFullYear();
    const month = (now.getMonth() + 1).toString().padStart(2, '0');
    const day = now.getDate().toString().padStart(2, '0');
    this.setData({
      today: `${year}-${month}-${day}`
    });

    // 2. 先获取登录用户信息
    const userInfo = wx.getStorageSync('userInfo');
    if (!userInfo || !userInfo.userId) {
      wx.showModal({
        title: '提示',
        content: '请先登录',
        showCancel: false,
        success: () => {
          wx.redirectTo({ url: '/pages/login/login' });
        }
      });
      return;
    }

    // 3. 拉取该用户名下审批通过的无人机列表
    this.getApprovedDrones(userInfo.userId);
  },

  /**
   * 从后端拉取审批通过的无人机列表（筛选 approval_status=1）
   * @param {string} userId - 用户ID
   */
  getApprovedDrones(userId) {
    wx.showLoading({ title: '加载无人机信息...' });
    cloudFunc.getMyReport({ user_id: userId }).then(res => {
      wx.hideLoading();
      if (res.code === 0) {
        // 核心筛选：仅保留审批通过的无人机
        const approvedDrones = res.data.filter(drone => drone.approval_status == 1);
        // 为每个无人机添加显示字段
        const dronesWithDisplay = approvedDrones.map(drone => ({
          ...drone,
          displayText: `${drone.drone_brand} ${drone.drone_model}`
        }));
        this.setData({
          approvedDrones: dronesWithDisplay,
          selectedDroneIndex: approvedDrones.length > 0 ? 0 : -1,
          droneDisplayKey: 'displayText',
          selectedDroneDisplay: approvedDrones.length > 0 ? `${approvedDrones[0].drone_brand} ${approvedDrones[0].drone_model}` : ''
        });

        // 更新当前选中无人机的用户信息
        if (approvedDrones.length > 0) {
          this.updateCurrentUserInfo(0);
        }
      } else {
        wx.showToast({
          title: '无人机列表加载失败',
          icon: 'none',
          duration: 2000
        });
      }
    }).catch(err => {
      wx.hideLoading();
      console.error('获取无人机列表失败：', err);
      wx.showToast({
        title: '网络错误，请重试',
        icon: 'none',
        duration: 2000
      });
    });
  },

  /**
   * 更新当前选中无人机的用户信息
   * @param {number} index - 选中的无人机索引
   */
  updateCurrentUserInfo(index) {
    const drone = this.data.approvedDrones[index];
    if (drone) {
      this.setData({
        currentUserInfo: {
          name: drone.name || '',
          id_card: drone.id_card || '',
          phone: drone.phone || '',
          town: drone.town || ''
        }
      });
    }
  },

  /**
   * 地图选点功能（调用微信原生API）
   */
  chooseLocation() {
    // 检查是否授权位置权限
    wx.getSetting({
      success: (res) => {
        console.log('getSetting结果：', res);
        console.log('位置权限状态：', res.authSetting['scope.userLocation']);

        if (!res.authSetting['scope.userLocation']) {
          // 未授权，先请求授权
          wx.authorize({
            scope: 'scope.userLocation',
            success: () => {
              console.log('授权成功，打开地图选择器');
              this.openMapPicker();
            },
            fail: (err) => {
              console.log('授权失败：', err);
              wx.showModal({
                title: '权限提示',
                content: '需要获取你的位置权限才能选择起飞位置，请前往设置开启',
                confirmText: '去设置',
                success: (modalRes) => {
                  if (modalRes.confirm) {
                    wx.openSetting(); // 跳转到权限设置页
                  }
                }
              });
            }
          });
        } else {
          // 已授权，直接打开地图选择器
          console.log('已授权，直接打开地图选择器');
          this.openMapPicker();
        }
      },
      fail: (err) => {
        console.log('getSetting失败：', err);
        wx.showToast({
          title: '权限检查失败',
          icon: 'none'
        });
      }
    });
  },

  /**
   * 打开地图选择器（核心逻辑）
   */
  openMapPicker() {
    const that = this;
    console.log('开始调用chooseLocation');

    wx.chooseLocation({
      success: (res) => {
        console.log('选点成功：', res);

        // 限制只能在云和县区域选择
        // 云和县全境范围（扩展到包含所有乡镇）
        // 纬度范围：27.80 - 28.25（包含长汀等偏远乡镇）
        // 经度范围：119.20 - 119.85
        const lat = res.latitude;
        const lng = res.longitude;

        if (lat < 27.80 || lat > 28.25 || lng < 119.20 || lng > 119.85) {
          wx.showModal({
            title: '位置超出范围',
            content: '请选择云和县区域内的起飞位置',
            showCancel: false
          });
          return;
        }

        // 检查是否在禁飞区域内
        this.checkNoFlyZone(lat, lng).then(inNoFlyZone => {
          if (inNoFlyZone) {
            wx.showModal({
              title: '禁飞区域',
              content: '该位置为禁飞区域，请重新选择',
              showCancel: false
            });
            return;
          }

          // 成功选点后更新表单数据
          that.setData({
            'flightForm.location': {
              latitude: lat,
              longitude: lng,
              address: res.address || res.name
            }
          });
        });
      },
      fail: (err) => {
        console.log('chooseLocation失败：', err);
        // 仅在非用户主动取消时提示错误
        if (err.errMsg !== 'chooseLocation:fail cancel') {
          wx.showToast({
            title: '位置选择失败：' + err.errMsg,
            icon: 'none',
            duration: 3000
          });
        }
      }
    });
  },

  /**
   * 检查是否在禁飞区域内
   */
  checkNoFlyZone(lat, lng) {
    return cloudFunc.checkNoFlyZone({ latitude: lat, longitude: lng })
      .then(res => res && res.inNoFlyZone)
      .catch(() => false); // 检查失败时允许选择
  },

  /**
   * 选择无人机（下拉选择器回调）
   * @param {Object} e - 选择器事件对象
   */
  onDroneChange(e) {
    const index = e.detail.value;
    const drone = this.data.approvedDrones[index];
    this.setData({
      selectedDroneIndex: index,
      selectedDroneDisplay: drone ? `${drone.drone_brand} ${drone.drone_model}` : ''
    });

    // 更新用户信息为当前选中无人机对应的信息
    this.updateCurrentUserInfo(index);
  },

  /**
   * 选择飞行日期
   * @param {Object} e - 日期选择器事件对象
   */
  onDateChange(e) {
    this.setData({
      'flightForm.flightDate': e.detail.value
    });
  },

  /**
   * 选择飞行开始时间
   * @param {Object} e - 时间选择器事件对象
   */
  onStartTimeChange(e) {
    this.setData({
      'flightForm.startTime': e.detail.value
    });
  },

  /**
   * 选择飞行结束时间
   * @param {Object} e - 时间选择器事件对象
   */
  onEndTimeChange(e) {
    this.setData({
      'flightForm.endTime': e.detail.value
    });
  },

  /**
   * 选择飞行用途
   * @param {Object} e - 用途选择器事件对象
   */
  onPurposeChange(e) {
    this.setData({
      selectedPurposeIndex: e.detail.value
    });
  },

  /**
   * 输入框内容变化（高度、备注）
   * @param {Object} e - 输入框事件对象
   */
  onInputChange(e) {
    const { field } = e.currentTarget.dataset;
    this.setData({
      [`flightForm.${field}`]: e.detail.value
    });
  },

  /**
   * 表单校验（提交前必走）
   * @returns {boolean} - 校验结果
   */
  validateForm() {
    const { flightForm, selectedPurposeIndex, purposeList } = this.data;

    console.log('=== 开始表单校验 ===');
    console.log('flightForm:', flightForm);
    console.log('selectedPurposeIndex:', selectedPurposeIndex);
    console.log('purposeList:', purposeList);

    // 1. 校验起飞位置
    if (!flightForm.location.address) {
      console.log('校验失败：未选择起飞位置');
      wx.showToast({ title: '请选择起飞位置', icon: 'none' });
      return false;
    }

    // 2. 校验飞行日期
    if (!flightForm.flightDate) {
      console.log('校验失败：未选择飞行日期');
      wx.showToast({ title: '请选择飞行日期', icon: 'none' });
      return false;
    }

    // 3. 校验飞行时段（开始+结束都要选）
    if (!flightForm.startTime || !flightForm.endTime) {
      console.log('校验失败：未选择完整的飞行时段', flightForm.startTime, flightForm.endTime);
      wx.showToast({ title: '请选择完整的飞行时段', icon: 'none' });
      return false;
    }

    // 4. 校验时段逻辑（结束时间不能早于开始时间）
    const start = flightForm.startTime.replace(':', '');
    const end = flightForm.endTime.replace(':', '');
    if (Number(end) <= Number(start)) {
      console.log('校验失败：结束时间早于开始时间');
      wx.showToast({ title: '结束时间不能早于开始时间', icon: 'none' });
      return false;
    }

    // 5. 校验飞行高度（0-120米，符合无人机管控规范）
    const height = Number(flightForm.flightHeight);
    console.log('飞行高度:', flightForm.flightHeight, '转换后:', height);
    if (!flightForm.flightHeight || isNaN(height) || height <= 0 || height > 120) {
      console.log('校验失败：飞行高度不合法');
      wx.showToast({ title: '请输入0-120米之间的飞行高度', icon: 'none' });
      return false;
    }

    // 6. 校验飞行用途
    if (selectedPurposeIndex === -1 || !purposeList[selectedPurposeIndex]) {
      console.log('校验失败：未选择飞行用途');
      wx.showToast({ title: '请选择飞行用途', icon: 'none' });
      return false;
    }

    console.log('=== 表单校验通过 ===');
    return true;
  },

  /**
   * 提交报备申请（核心业务逻辑）
   */
  submitReport() {
    // 1. 检查用户是否登录
    const loginUserInfo = wx.getStorageSync('userInfo');
    if (!loginUserInfo || !loginUserInfo.userId) {
      wx.showModal({
        title: '提示',
        content: '请先登录',
        showCancel: false,
        success: () => {
          wx.redirectTo({
            url: '/pages/login/login'
          });
        }
      });
      return;
    }

    // 2. 先校验表单
    if (!this.validateForm()) return;

    // 3. 防止重复提交
    if (this.data.isSubmitting) return;
    this.setData({ isSubmitting: true });

    // 4. 组装提交数据
    const { approvedDrones, selectedDroneIndex, flightForm, purposeList, selectedPurposeIndex } = this.data;
    const selectedDrone = approvedDrones[selectedDroneIndex];

    console.log('=== 准备提交的数据 ===');
    console.log('selectedDrone:', selectedDrone);
    console.log('flightForm:', flightForm);

    // 从当前选中的无人机记录中获取用户信息（避免被其他登记覆盖）
    const submitData = {
      // 添加用户ID
      user_id: loginUserInfo.userId,
      // 用户基础信息（从当前选中的无人机记录中获取）
      user_name: selectedDrone.name || '',
      user_id_card: selectedDrone.id_card || '',
      user_phone: selectedDrone.phone || '',
      user_town: selectedDrone.town || '',
      // 无人机信息（选中的审批通过无人机）
      drone_id: selectedDrone.id,
      drone_type: `${selectedDrone.drone_brand} ${selectedDrone.drone_model}`,
      drone_sn: selectedDrone.sn || '未提供',
      // 飞行报备核心信息
      flight_address: flightForm.location.address,
      flight_latitude: flightForm.location.latitude,
      flight_longitude: flightForm.location.longitude,
      flight_date: flightForm.flightDate,
      flight_start_time: flightForm.startTime,
      flight_end_time: flightForm.endTime,
      flight_height: Number(flightForm.flightHeight),
      flight_purpose: purposeList[selectedPurposeIndex],
      flight_remark: flightForm.remark || ''
    };

    console.log('=== 提交给云函数的完整数据 ===');
    console.log('user_name:', submitData.user_name);
    console.log('user_id_card:', submitData.user_id_card);
    console.log('user_phone:', submitData.user_phone);
    console.log('user_town:', submitData.user_town);
    console.log('完整数据:', submitData);

    // 5. 调用后端报备接口
    cloudFunc.submitFlightReport(submitData).then(res => {
      console.log('=== 云函数返回结果 ===');
      console.log('返回值:', res);

      if (res.code === 0) {
        // 提交成功后请求订阅消息授权（接收审批结果通知）
        wx.requestSubscribeMessage({
          tmplIds: ['E8wdD0Bqs8oEJzmKW1dNv_7FRdMCeFqC'],
          complete: () => {
            wx.showToast({
              title: '报备申请提交成功',
              icon: 'success',
              duration: 2000
            });
            this.resetForm();
            setTimeout(() => {
              wx.navigateBack({ delta: 1 });
            }, 1500);
          }
        });
      } else {
        wx.showToast({
          title: res.msg || '提交失败',
          icon: 'none',
          duration: 2000
        });
      }
    }).catch(err => {
      console.error('报备提交失败：', err);
      wx.showToast({
        title: '网络错误，提交失败',
        icon: 'none',
        duration: 2000
      });
    }).finally(() => {
      // 无论成功失败，都解除提交锁
      this.setData({ isSubmitting: false });
    });
  },

  /**
   * 重置表单（提交成功后）
   */
  resetForm() {
    this.setData({
      flightForm: {
        location: { latitude: '', longitude: '', address: '' },
        flightDate: '',
        startTime: '',
        endTime: '',
        flightHeight: '',
        remark: ''
      },
      selectedPurposeIndex: 0
    });
  },

  /**
   * 跳转到无人机实名登记页面
   */
  gotoRegister() {
    wx.navigateTo({
      url: '/pages/register/register' // 替换为你的实名登记页面路径
    });
  },

  /**
   * 身份证号脱敏处理（保护隐私）
   * @param {string} idCard - 原始身份证号
   * @returns {string} - 脱敏后的身份证号
   */
  formatIdCard(idCard) {
    if (!idCard || idCard.length !== 18) return '';
    return idCard.replace(/(\d{6})\d{8}(\d{4})/, '$1********$2');
  },

  /**
   * 重置表单
   */
  resetForm() {
    this.setData({
      flightForm: {
        location: { latitude: '', longitude: '', address: '' },
        flightDate: '',
        startTime: '',
        endTime: '',
        flightHeight: '',
        remark: ''
      },
      selectedPurposeIndex: 0
    });
  }
});