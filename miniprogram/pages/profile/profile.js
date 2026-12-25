// pages/profile/profile.js
const app = getApp();

Page({
  data: {
    userInfo: {},
    // 自定义弹框状态
    showInputModal: false,
    modalTitle: '',
    modalDesc: '',
    modalPlaceholder: '',
    modalInputType: 'text',
    modalIsPassword: false,
    modalValue: '',
    // 回调函数类型
    modalCallback: null,
    modalCallback2: null  // 用于两步输入
  },

  onLoad() {
    this.setData({
      userInfo: app.globalData.userInfo || {}
    });
  },

  onShow() {
    // 刷新用户信息
    this.setData({
      userInfo: app.globalData.userInfo || {}
    });
  },

  // 获取用户ID
  getUserId() {
    return this.data.userInfo._id;
  },

  // 显示自定义输入弹框
  showInput(title, desc, placeholder, inputType = 'text', isPassword = false, callback = null) {
    this.setData({
      showInputModal: true,
      modalTitle: title,
      modalDesc: desc,
      modalPlaceholder: placeholder,
      modalInputType: inputType,
      modalIsPassword: isPassword,
      modalValue: '',  // 始终清空，不保留任何内容
      modalCallback: callback
    });
  },

  // 弹框输入事件
  onModalInput(e) {
    this.setData({
      modalValue: e.detail.value
    });
  },

  // 取消输入
  onCancelInput() {
    this.setData({
      showInputModal: false,
      modalValue: ''
    });
    // 如果有回调，调用它并传入 null 表示取消
    if (this.data.modalCallback) {
      this.data.modalCallback(null);
    }
    if (this.data.modalCallback2) {
      this.data.modalCallback2(null);
    }
  },

  // 确认输入
  onConfirmInput() {
    const value = this.data.modalValue.trim();
    
    // 清空弹框
    this.setData({
      showInputModal: false,
      modalValue: ''
    });

    // 调用回调函数
    if (this.data.modalCallback) {
      this.data.modalCallback(value);
    }
  },

  // 修改用户名
  onEditUsername() {
    this.showInput(
      '修改用户名',
      '请输入新用户名（3-20个字符）',
      '请输入新用户名',
      'text',
      false,
      (newUsername) => {
        if (!newUsername) return;

        if (newUsername.length < 3 || newUsername.length > 20) {
          wx.showToast({
            title: '用户名长度应为3-20个字符',
            icon: 'none'
          });
          return;
        }

        wx.showLoading({ title: '提交中...' });
        
        wx.cloud.callFunction({
          name: 'updateUserInfo',
          data: {
            userId: this.getUserId(),
            type: 'username',
            username: newUsername
          }
        }).then(res => {
          wx.hideLoading();
          
          if (res.result.code === 200) {
            const userData = res.result.data;
            app.globalData.userInfo = userData;
            wx.setStorageSync('userInfo', userData);
            
            this.setData({
              userInfo: userData
            });

            wx.showToast({
              title: '用户名修改成功',
              icon: 'success'
            });
          } else {
            wx.showToast({
              title: res.result.message || '修改失败',
              icon: 'none'
            });
          }
        }).catch(err => {
          wx.hideLoading();
          console.error('修改用户名失败：', err);
          wx.showToast({
            title: '修改失败，请重试',
            icon: 'none'
          });
        });
      }
    );
  },

  // 重置密码（3步：原密码 -> 新密码 -> 确认）
  onResetPassword() {
    const self = this;

    // 第一步：输入原密码
    this.showInput(
      '重置密码 - 第1步',
      '请先输入原密码',
      '请输入原密码',
      'text',
      true,
      function(oldPassword) {
        if (!oldPassword) return;

        // 第二步：输入新密码
        self.showInput(
          '重置密码 - 第2步',
          '请输入新密码（至少6个字符）',
          '请输入新密码',
          'text',
          true,
          function(newPassword) {
            if (!newPassword) return;

            if (newPassword.length < 6) {
              wx.showToast({
                title: '密码长度不能少于6个字符',
                icon: 'none'
              });
              return;
            }

            // 第三步：确认新密码
            self.showInput(
              '重置密码 - 第3步',
              '请再次输入新密码',
              '请再次输入新密码',
              'text',
              true,
              function(confirmPassword) {
                if (!confirmPassword) return;

                if (newPassword !== confirmPassword) {
                  wx.showToast({
                    title: '两次输入的密码不一致',
                    icon: 'none'
                  });
                  return;
                }

                // 提交重置密码
                wx.showLoading({ title: '提交中...' });
                
                wx.cloud.callFunction({
                  name: 'updateUserInfo',
                  data: {
                    userId: self.getUserId(),
                    type: 'password',
                    oldPassword: oldPassword,
                    newPassword: newPassword
                  }
                }).then(res => {
                  wx.hideLoading();
                  
                  if (res.result.code === 200) {
                    wx.showToast({
                      title: '密码重置成功',
                      icon: 'success'
                    });
                  } else {
                    wx.showToast({
                      title: res.result.message || '重置失败',
                      icon: 'none'
                    });
                  }
                }).catch(err => {
                  wx.hideLoading();
                  console.error('重置密码失败：', err);
                  wx.showToast({
                    title: '重置失败，请重试',
                    icon: 'none'
                  });
                });
              }
            );
          }
        );
      }
    );
  },

  // 更新微信信息
  onUpdateWechat() {
    wx.showLoading({ title: '获取中...' });

    // 获取微信信息
    wx.getUserProfile({
      desc: '用于更新您的头像和昵称',
      success: (res) => {
        wx.hideLoading();

        const userInfo = res.userInfo;
        
        wx.showLoading({ title: '更新中...' });

        wx.cloud.callFunction({
          name: 'updateUserInfo',
          data: {
            userId: this.getUserId(),
            type: 'wechat',
            nickname: userInfo.nickName,
            avatarUrl: userInfo.avatarUrl
          }
        }).then(res => {
          wx.hideLoading();
          
          if (res.result.code === 200) {
            const userData = res.result.data;
            app.globalData.userInfo = userData;
            wx.setStorageSync('userInfo', userData);
            
            this.setData({
              userInfo: userData
            });

            wx.showToast({
              title: '微信信息更新成功',
              icon: 'success'
            });
          } else {
            wx.showToast({
              title: res.result.message || '更新失败',
              icon: 'none'
            });
          }
        }).catch(err => {
          wx.hideLoading();
          console.error('更新微信信息失败：', err);
          wx.showToast({
            title: '更新失败，请重试',
            icon: 'none'
          });
        });
      },
      fail: (err) => {
        wx.hideLoading();
        if (err.errMsg && err.errMsg.indexOf('auth deny') !== -1) {
          wx.showToast({
            title: '需要授权才能更新',
            icon: 'none'
          });
        } else {
          wx.showToast({
            title: '获取失败',
            icon: 'none'
          });
        }
      }
    });
  },

  // 退出登录
  onLogout() {
    wx.showModal({
      title: '提示',
      content: '确定要退出登录吗？',
      success: (res) => {
        if (res.confirm) {
          // 清除登录状态
          app.globalData.userInfo = null;
          app.globalData.openid = null;
          app.globalData.isAdmin = false;
          
          wx.removeStorageSync('userInfo');
          wx.removeStorageSync('openid');
          wx.removeStorageSync('isAdmin');

          wx.showToast({
            title: '已退出登录',
            icon: 'success'
          });

          setTimeout(() => {
            wx.redirectTo({
              url: '/pages/login/login'
            });
          }, 1000);
        }
      }
    });
  }
});
