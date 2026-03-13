// 引入云函数调用工具
const cloudFunc = require('../../utils/cloud-func.js');

Page({
  data: {
    phone: '',
    code: '',
    isLoading: false,
    isSending: false,
    countdown: 0,
    agreed: false
  },

  onLoad() {
    // 检查是否已登录
    const userInfo = wx.getStorageSync('userInfo');
    if (userInfo && userInfo.userId) {
      // 已登录，根据用户类型跳转
      if (userInfo.isAdmin) {
        wx.redirectTo({
          url: '/pages/admin/admin'
        });
      } else {
        wx.switchTab({
          url: '/pages/index/index'
        });
      }
      return;
    }

    // 自动回填上次登录的手机号
    const lastPhone = wx.getStorageSync('lastLoginPhone');
    if (lastPhone) {
      this.setData({ phone: lastPhone });
    }
  },

  onPhoneInput(e) {
    this.setData({
      phone: e.detail.value
    });
  },

  onCodeInput(e) {
    this.setData({
      code: e.detail.value
    });
  },

  // 发送验证码
  sendCode() {
    const phone = this.data.phone;

    // 验证手机号
    if (!phone) {
      wx.showToast({
        title: '请输入手机号',
        icon: 'none'
      });
      return;
    }

    if (!/^1[3-9]\d{9}$/.test(phone)) {
      wx.showToast({
        title: '手机号格式不正确',
        icon: 'none'
      });
      return;
    }

    this.setData({ isSending: true });
    wx.showLoading({ title: '发送中...' });

    // 调用云函数发送验证码
    cloudFunc.sendSms({ phone })
      .then(res => {
        wx.hideLoading();
        this.setData({ isSending: false });

        if (res.code === 0) {
          wx.showToast({
            title: '验证码已发送',
            icon: 'success'
          });

          // 开始倒计时
          this.startCountdown();
        } else {
          wx.showToast({
            title: res.msg || '发送失败',
            icon: 'none'
          });
        }
      })
      .catch(err => {
        wx.hideLoading();
        this.setData({ isSending: false });
        console.log('发送验证码失败：', err);
        wx.showToast({
          title: '连接服务器失败，请检查网络',
          icon: 'none',
          duration: 2000
        });
      });
  },

  // 倒计时
  startCountdown() {
    let countdown = 60;
    this.setData({ countdown });

    const timer = setInterval(() => {
      countdown--;
      this.setData({ countdown });

      if (countdown <= 0) {
        clearInterval(timer);
      }
    }, 1000);
  },

  // 手机号验证码登录（统一登录）
  handleLogin() {
    const phone = this.data.phone;
    const code = this.data.code;

    // 验证是否同意协议
    if (!this.data.agreed) {
      wx.showToast({
        title: '请先阅读并同意协议',
        icon: 'none'
      });
      return;
    }

    // 验证手机号
    if (!phone) {
      wx.showToast({
        title: '请输入手机号',
        icon: 'none'
      });
      return;
    }

    if (!/^1[3-9]\d{9}$/.test(phone)) {
      wx.showToast({
        title: '手机号格式不正确',
        icon: 'none'
      });
      return;
    }

    // 验证验证码
    if (!code) {
      wx.showToast({
        title: '请输入验证码',
        icon: 'none'
      });
      return;
    }

    if (!/^\d{6}$/.test(code)) {
      wx.showToast({
        title: '验证码格式不正确',
        icon: 'none'
      });
      return;
    }

    this.setData({ isLoading: true });

    // 保存登录手机号，方便下次自动回填
    wx.setStorageSync('lastLoginPhone', phone);

    // 调用云函数登录
    cloudFunc.userLogin({ phone, code })
      .then(res => {
        this.setData({ isLoading: false });

        if (res.code === 0) {
          const userInfo = res.data;

          // 保存用户信息到本地
          wx.setStorageSync('userInfo', userInfo);

          // 如果是管理员，同时保存到adminInfo
          if (userInfo.isAdmin) {
            const adminInfo = {
              adminId: userInfo.adminId,
              username: userInfo.username,
              realName: userInfo.realName,
              phone: userInfo.phone,
              roleType: userInfo.roleType,
              managedTowns: userInfo.managedTowns
            };
            wx.setStorageSync('adminInfo', adminInfo);
          }

          wx.showToast({
            title: userInfo.isNewUser ? '注册成功' : '登录成功',
            icon: 'success',
            duration: 1500
          });

          // 延迟跳转
          setTimeout(() => {
            if (userInfo.isAdmin) {
              // 管理员直接跳转到审批页面
              wx.redirectTo({
                url: '/pages/admin/admin'
              });
            } else {
              // 普通用户跳转到首页
              wx.switchTab({
                url: '/pages/index/index'
              });
            }
          }, 1500);
        } else {
          wx.showToast({
            title: res.msg || '登录失败',
            icon: 'none'
          });
        }
      })
      .catch(err => {
        this.setData({ isLoading: false });
        console.log('登录失败：', err);
        wx.showToast({
          title: '网络错误，请重试',
          icon: 'none'
        });
      });
  },



  // 微信手机号快速登录（可选功能）
  getPhoneNumber(e) {
    if (e.detail.errMsg !== 'getPhoneNumber:ok') {
      wx.showToast({
        title: '获取手机号失败',
        icon: 'none'
      });
      return;
    }

    const code = e.detail.code;

    wx.showLoading({ title: '登录中...' });

    // 调用云函数登录
    cloudFunc.userLogin({ code })
      .then(res => {
        wx.hideLoading();

        if (res.code === 0) {
          const userInfo = res.data;

          // 保存用户信息
          wx.setStorageSync('userInfo', userInfo);

          wx.showToast({
            title: '登录成功',
            icon: 'success'
          });

          // 跳转到首页
          setTimeout(() => {
            wx.switchTab({
              url: '/pages/index/index'
            });
          }, 1500);
        }
      })
      .catch(() => {
        wx.hideLoading();
        wx.showToast({
          title: '登录失败',
          icon: 'none'
        });
      });
  },

  // 切换协议勾选
  toggleAgreement() {
    this.setData({
      agreed: !this.data.agreed
    });
  },

  // 显示用户协议
  showUserAgreement() {
    wx.navigateTo({
      url: '/pages/user-agreement/user-agreement'
    });
  },

  // 显示隐私政策
  showPrivacyPolicy() {
    wx.navigateTo({
      url: '/pages/privacy-policy/privacy-policy'
    });
  }
});
