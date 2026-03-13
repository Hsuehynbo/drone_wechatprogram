Page({
  data: {
    activeTab: 0,
    tabs: [
      {
        title: '无人驾驶航空器飞行管理暂行条例',
        type: '国家条例'
      },
      {
        title: '浙江省无人驾驶航空器公共安全管理规定',
        type: '地方规定',
        date: '2019年3月28日'
      }
    ]
  },

  onLoad(options) {
    // 根据传入的参数设置显示的法律条文
    if (options.id) {
      const policyId = parseInt(options.id);
      // policyId 1 代表第一个法律,2 代表第二个法律
      this.setData({
        activeTab: policyId - 1
      });
    }
  },

  switchTab(e) {
    const index = e.currentTarget.dataset.index;
    this.setData({
      activeTab: index
    });
  }
});
