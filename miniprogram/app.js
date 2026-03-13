App({
  onLaunch() {
    console.log('无人机报备系统启动')

    // 检查小程序更新
    const updateManager = wx.getUpdateManager()
    
    updateManager.onCheckForUpdate(function (res) {
      // 请求完新版本信息的回调
      console.log('是否有新版本:', res.hasUpdate)
    })
 
    updateManager.onUpdateReady(function () {
      wx.showModal({
        title: '更新提示',
        content: '新版本已经准备好，是否重启应用？',
        success: function (res) {
          if (res.confirm) {
            // 新的版本已经下载好，调用 applyUpdate 应用新版本并重启
            updateManager.applyUpdate()
          }
        }
      })
    })
 
    updateManager.onUpdateFailed(function () {
      // 新版本下载失败
      wx.showToast({
        title: '更新失败',
        icon: 'none',
        duration: 2000
      })
    })

    // 初始化云开发
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力')
    } else {
      wx.cloud.init({
        env: 'cloud1-1g8rymkce5b75c5c',
        traceUser: true
      })
      console.log('✅ 云开发初始化成功，环境ID: cloud1-1g8rymkce5b75c5c')
    }
  },
  globalData: {
    userInfo: null,
    droneList: [],
    reportList: []
  }
})