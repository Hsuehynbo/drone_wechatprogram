Page({
  data: {
    userInfo: null,
    bannerItems: [
      {
        icon: '📝',
        title: '如何进行实名登记',
        desc: '填写无人机信息、个人信息，上传相关照片，提交后等待审核即可完成登记。',
        detail: '实名登记流程：\n\n1. 点击"无人机实名登记"按钮\n2. 填写个人信息（姓名、身份证号、联系方式等）\n3. 填写无人机信息（品牌、型号、SN码、飞控序列号等）\n4. 上传必要照片（身份证正反面、无人机整机照、SN码实拍照等）\n5. 提交后等待管理员审核\n6. 审核通过后即可进行飞行报备',
        '--bg-start': '#4facfe',
        '--bg-end': '#00f2fe'
      },
      {
        icon: '🛫',
        title: '如何申请飞行报备',
        desc: '填写飞行计划信息，包括飞行时间、地点、高度、用途等，提交后等待审核。',
        detail: '飞行报备流程：\n\n1. 确保已通过实名登记审核\n2. 点击"起飞报备申请"按钮\n3. 选择已登记的无人机\n4. 填写飞行信息（时间、地点、高度、用途等）\n5. 提交后等待管理员审核\n6. 审核通过后方可按计划飞行\n7. 飞行结束后请及时结束报备',
        '--bg-start': '#fa709a',
        '--bg-end': '#fee140'
      },
      {
        icon: '⚠️',
        title: '注意事项',
        desc: '请务必在飞行前完成实名登记和飞行报备，违规飞行将面临处罚。',
        detail: '重要注意事项：\n\n1. 飞行前必须完成实名登记\n2. 飞行前必须申请飞行报备\n3. 严禁在禁飞区域飞行\n4. 飞行高度不得超过120米\n5. 飞行时应遵守相关法律法规\n6. 注意安全，避免伤人或损坏财物\n7. 发现问题及时报告相关部门',
        '--bg-start': '#667eea',
        '--bg-end': '#764ba2'
      }
    ]
  },

  onShow() {
    // 检查当前用户登录状态
    const userInfo = wx.getStorageSync('userInfo');
    if (userInfo) {
      this.setData({
        userInfo: userInfo
      });
    } else {
      this.setData({
        userInfo: null
      });
    }
  },

  goRegister() {
    wx.navigateTo({
      url: '/pages/register/register'
    })
  },
  goReport() {
    wx.navigateTo({
      url: '/pages/report/report'
    })
  },
  handleLogout() {
    wx.showModal({
      title: '提示',
      content: '确定要退出登录吗？',
      success: (res) => {
        if (res.confirm) {
          // 清除用户信息和管理员信息
          wx.removeStorageSync('userInfo');
          wx.removeStorageSync('adminInfo');
          this.setData({
            userInfo: null
          });
          wx.showToast({
            title: '已退出登录',
            icon: 'success'
          });
          // 跳转到登录页面
          setTimeout(() => {
            wx.redirectTo({
              url: '/pages/login/login'
            });
          }, 1000);

        }
      }
    });
  },

  // 跳转到政策法规页面
  goPolicy(e) {
    const policyId = e.currentTarget.dataset.policy;
    wx.navigateTo({
      url: `/pages/policy/policy?id=${policyId}`
    });
  },

  // 跳转到操作指南详情页
  goGuideDetail(e) {
    const index = e.currentTarget.dataset.index;
    wx.navigateTo({
      url: `/pages/guide-detail/guide-detail?index=${index}`
    });
  },

  // 显示用户协议
  showUserAgreement() {
    wx.showModal({
      title: '用户协议',
      content: '云和县无人机管控平台用户协议\n\n1. 本平台仅供云和县境内无人机使用者使用\n2. 用户需提供真实身份信息\n3. 用户需完成UOM实名登记\n4. 使用本平台需遵守相关法律法规\n5. 违规使用将承担相应责任\n\n详细条款请咨询管理部门',
      showCancel: false,
      confirmText: '我知道了'
    });
  },

  // 显示隐私政策
  showPrivacyPolicy() {
    wx.showModal({
      title: '隐私政策',
      content: '隐私保护承诺\n\n1. 我们承诺保护您的个人信息安全\n2. 收集的信息仅用于无人机管理服务\n3. 不会未经同意分享您的个人信息\n4. 采用加密技术保护数据传输\n5. 您有权查询、更正个人信息\n\n如有疑问请联系客服',
      showCancel: false,
      confirmText: '我知道了'
    });
  },


})