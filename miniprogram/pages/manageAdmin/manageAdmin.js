const cloudFunc = require('../../utils/cloud-func.js');

Page({
  data: {
    adminList: [],
    loading: false,
    page: 1,
    pageSize: 20,
    hasMore: true,
    keyword: '',
    showModal: false,
    editingAdmin: null,
    roleTypeIndex: 0
  },

  onLoad() {
    this.loadAdminList();
  },

  onShow() {
    if (this.data.adminList.length > 0) {
      this.loadAdminList();
    }
  },

  async loadAdminList(refresh = false) {
    if (refresh) {
      this.setData({ page: 1, hasMore: true });
    }

    const { page, pageSize, keyword } = this.data;
    this.setData({ loading: true });

    try {
      const res = await cloudFunc.getAdminList({
        page: refresh ? 1 : page,
        pageSize: pageSize,
        keyword: keyword || undefined
      });

      if (res.code === 0) {
        const list = res.data.list || [];
        this.setData({
          adminList: refresh ? list : [...this.data.adminList, ...list],
          hasMore: list.length >= pageSize
        });
      }
    } catch (err) {
      console.error('加载管理员列表失败：', err);
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      });
    } finally {
      this.setData({ loading: false });
    }
  },

  onSearchInput(e) {
    this.setData({ keyword: e.detail.value });
  },

  onSearch() {
    this.loadAdminList(true);
  },

  loadMore() {
    if (this.data.hasMore && !this.data.loading) {
      this.setData({ page: this.data.page + 1 });
      this.loadAdminList();
    }
  },

  showAddModal() {
    this.setData({ showModal: true, editingAdmin: null, roleTypeIndex: 0 });
  },

  showEditModal(e) {
    const item = e.currentTarget.dataset.item;
    this.setData({
      showModal: true,
      editingAdmin: item,
      roleTypeIndex: item.role_type === 1 ? 0 : 1
    });
  },

  onRoleTypeChange(e) {
    this.setData({ roleTypeIndex: parseInt(e.detail.value) });
  },

  hideModal() {
    this.setData({ showModal: false, editingAdmin: null });
  },

  stopPropagation() {
    // 阻止事件冒泡，防止点击模态框内部时关闭
  },

  async addAdmin(e) {
    const { username, password, realName, phone } = e.detail.value;
    const roleTypeIndex = this.data.roleTypeIndex;

    if (!username || !password || !realName) {
      wx.showToast({
        title: '请填写完整信息',
        icon: 'none'
      });
      return;
    }

    this.setData({ loading: true });

    try {
      const res = await cloudFunc.addAdmin({
        username,
        password,
        realName,
        phone: phone || undefined,
        roleType: roleTypeIndex === 0 ? 1 : 2  // 0: 超级管理员(1), 1: 普通管理员(2)
      });

      if (res.code === 0) {
        wx.showToast({
          title: res.msg,
          icon: 'success'
        });
        this.hideModal();
        this.loadAdminList(true);
      } else {
        wx.showToast({
          title: res.msg || '添加失败',
          icon: 'none'
        });
      }
    } catch (err) {
      console.error('添加管理员失败：', err);
      wx.showToast({
        title: '添加失败',
        icon: 'none'
      });
    } finally {
      this.setData({ loading: false });
    }
  },

  async updateAdmin(e) {
    const { username, realName, phone, newPassword } = e.detail.value;
    const admin = this.data.editingAdmin;
    const roleTypeIndex = this.data.roleTypeIndex;

    if (!username || !realName) {
      wx.showToast({
        title: '请填写完整信息',
        icon: 'none'
      });
      return;
    }

    this.setData({ loading: true });

    try {
      const res = await cloudFunc.updateAdmin({
        id: admin.id,
        username,
        realName,
        phone: phone || undefined,
        roleType: roleTypeIndex === 0 ? 1 : 2,  // 0: 超级管理员(1), 1: 普通管理员(2)
        password: newPassword && newPassword.trim() ? newPassword.trim() : undefined
      });

      if (res.code !== 0) {
        wx.showToast({
          title: res.msg || '更新失败',
          icon: 'none'
        });
        return;
      }

      wx.showToast({
        title: '更新成功',
        icon: 'success'
      });
      this.hideModal();
      this.loadAdminList(true);
    } catch (err) {
      console.error('更新管理员失败：', err);
      wx.showToast({
        title: '更新失败',
        icon: 'none'
      });
    } finally {
      this.setData({ loading: false });
    }
  },

  async deleteAdmin(e) {
    const id = e.currentTarget.dataset.id;

    wx.showModal({
      title: '确认删除',
      content: '确定要删除该管理员吗？删除后无法恢复。',
      success: async (res) => {
        if (res.confirm) {
          this.setData({ loading: true });

          try {
            const result = await wx.cloud.callFunction({
              name: 'server',
              data: {
                action: 'deleteAdmin',
                data: { id }
              }
            });

            const response = result.result;

            if (response.code === 0) {
              wx.showToast({
                title: '删除成功',
                icon: 'success'
              });
              this.loadAdminList(true);
            } else {
              wx.showToast({
                title: response.msg || '删除失败',
                icon: 'none'
              });
            }
          } catch (err) {
            console.error('删除管理员失败：', err);
            wx.showToast({
              title: '删除失败',
              icon: 'none'
            });
          } finally {
            this.setData({ loading: false });
          }
        }
      }
    });
  },

  onPullDownRefresh() {
    this.loadAdminList(true).then(() => {
      wx.stopPullDownRefresh();
    });
  }
});
