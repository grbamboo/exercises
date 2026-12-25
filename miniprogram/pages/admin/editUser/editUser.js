// pages/admin/editUser/editUser.js
Page({
  data: {
    userId: '',
    username: '',
    role: 'user',
    newPassword: '',
    loading: false
  },

  onLoad(options) {
    const { id, username, role } = options;
    this.setData({
      userId: id,
      username: username,
      role: role
    });
  },

  onRoleChange(e) {
    this.setData({
      role: e.detail.value
    });
  },

  onPasswordInput(e) {
    this.setData({
      newPassword: e.detail.value
    });
  },

  onSubmit() {
    const { userId, role, newPassword } = this.data;

    this.setData({ loading: true });

    wx.cloud.callFunction({
      name: 'updateUserRole',
      data: {
        userId: userId,
        role: role,
        newPassword: newPassword || null
      }
    }).then(res => {
      if (res.result.code === 200) {
        wx.showToast({
          title: '保存成功',
          icon: 'success',
          duration: 1500
        });

        setTimeout(() => {
          wx.navigateBack();
        }, 1500);
      } else {
        wx.showToast({
          title: res.result.message || '保存失败',
          icon: 'none'
        });
      }
    }).catch(err => {
      console.error('编辑用户失败：', err);
      wx.showToast({
        title: '保存失败，请重试',
        icon: 'none'
      });
    }).finally(() => {
      this.setData({ loading: false });
    });
  }
});
