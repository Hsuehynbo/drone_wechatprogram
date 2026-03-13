const cloudFunc = require('../../utils/cloud-func.js');

Page({
  data: {
    policeStations: [
      {
        key: 'chengbei',
        name: '城北派出所',
        jurisdiction: '凤凰山街道、浮云街道、赤石乡（云和湖片区）',
        phone: '',
        password: '123456',
        realName: '城北管理员',
        status: '未创建'
      },
      {
        key: 'chengnan',
        name: '城南派出所',
        jurisdiction: '元和街道、白龙山街道',
        phone: '',
        password: '123456',
        realName: '城南管理员',
        status: '未创建'
      },
      {
        key: 'meiyuan',
        name: '梅源派出所',
        jurisdiction: '崇头镇（含原梅源乡）',
        phone: '',
        password: '123456',
        realName: '梅源管理员',
        status: '未创建'
      },
      {
        key: 'shitang',
        name: '石塘派出所',
        jurisdiction: '石塘镇（含原朱村乡）',
        phone: '',
        password: '123456',
        realName: '石塘管理员',
        status: '未创建'
      },
      {
        key: 'jinshuitan',
        name: '紧水滩派出所',
        jurisdiction: '紧水滩镇',
        phone: '',
        password: '123456',
        realName: '紧水滩管理员',
        status: '未创建'
      }
    ],
    loading: false
  },

  onLoad() {
    // 设置默认真实姓名
    const stations = this.data.policeStations.map(s => ({
      ...s,
      realName: `${s.name.replace('派出所', '')}管理员`
    }));
    this.setData({ policeStations: stations });
  },

  onInputChange(e) {
    const { field, index } = e.currentTarget.dataset;
    const value = e.detail.value;
    const stations = [...this.data.policeStations];
    stations[index][field] = value;
    this.setData({ policeStations: stations });
  },

  async createSingleAdmin(e) {
    const { index } = e.currentTarget.dataset;
    const station = this.data.policeStations[index];

    if (!station.phone || !station.realName) {
      wx.showToast({
        title: '请填写手机号和真实姓名',
        icon: 'none'
      });
      return;
    }

    if (!/^1[3-9]\d{9}$/.test(station.phone)) {
      wx.showToast({
        title: '手机号格式不正确',
        icon: 'none'
      });
      return;
    }

    wx.showModal({
      title: '确认创建',
      content: `确定要创建${station.name}的管理员账号吗？\n\n手机号：${station.phone}\n密码：${station.password}`,
      success: async (res) => {
        if (res.confirm) {
          await this.createAdmin(index);
        }
      }
    });
  },

  async createAdmin(index) {
    const station = this.data.policeStations[index];
    this.setData({ loading: true });

    try {
      const res = await cloudFunc.callCloudFunction({
        action: 'initPoliceAdmins',
        data: {
          policeStationKey: station.key,
          phone: station.phone,
          password: station.password,
          realName: station.realName
        }
      });

      if (res.code === 0) {
        wx.showToast({
          title: res.msg,
          icon: 'success',
          duration: 2000
        });

        const stations = [...this.data.policeStations];
        stations[index].status = '已创建';
        this.setData({ policeStations: stations });
      } else {
        wx.showToast({
          title: res.msg || '创建失败',
          icon: 'none'
        });
      }
    } catch (err) {
      console.error('创建管理员失败：', err);
      wx.showToast({
        title: '创建失败',
        icon: 'none'
      });
    } finally {
      this.setData({ loading: false });
    }
  },

  async createAllAdmins() {
    // 检查是否所有派出所都填写了手机号
    for (const station of this.data.policeStations) {
      if (station.status === '未创建') {
        if (!station.phone || !station.realName) {
          wx.showToast({
            title: `${station.name}请填写手机号和真实姓名`,
            icon: 'none'
          });
          return;
        }
        if (!/^1[3-9]\d{9}$/.test(station.phone)) {
          wx.showToast({
            title: `${station.name}手机号格式不正确`,
            icon: 'none'
          });
          return;
        }
      }
    }

    wx.showModal({
      title: '确认创建',
      content: '确定要批量创建所有派出所的管理员账号吗？',
      success: async (res) => {
        if (res.confirm) {
          let successCount = 0;
          let failCount = 0;

          for (let i = 0; i < this.data.policeStations.length; i++) {
            const station = this.data.policeStations[i];
            if (station.status === '已创建') {
              successCount++;
              continue;
            }

            this.setData({ loading: true });

            try {
              const res = await cloudFunc.callCloudFunction({
                action: 'initPoliceAdmins',
                data: {
                  policeStationKey: station.key,
                  phone: station.phone,
                  password: station.password,
                  realName: station.realName
                }
              });

              if (res.code === 0) {
                const stations = [...this.data.policeStations];
                stations[i].status = '已创建';
                this.setData({ policeStations: stations });
                successCount++;
              } else {
                failCount++;
                wx.showToast({
                  title: `${station.name}创建失败: ${res.msg}`,
                  icon: 'none',
                  duration: 2000
                });
              }
            } catch (err) {
              console.error(`创建${station.name}失败：`, err);
              failCount++;
            }
          }

          this.setData({ loading: false });
          wx.showToast({
            title: `完成：成功${successCount}个，失败${failCount}个`,
            icon: successCount === this.data.policeStations.length ? 'success' : 'none',
            duration: 3000
          });
        }
      }
    });
  }
});
