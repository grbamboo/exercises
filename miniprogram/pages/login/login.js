// pages/login/login.js
const app = getApp();

Page({
  // 空操作函数，用于阻止事件冒泡
  noop() {},

  data: {
    loading: false,
    // 自定义弹框状态
    showInputModal: false,
    modalTitle: '',
    modalDesc: '',
    modalPlaceholder: '',
    modalIsPassword: false,
    modalInputValue: '',
    // 回调函数
    modalCallback: null,
    // 邀请码相关
    showInvitationModal: false,
    invitationCode: '',
    invitationUsername: '',
    openidCache: null  // 缓存openid
  },

  onLoad() {
    // 检查登录状态，pending/rejected 用户不允许自动登录
    if (app.globalData.userInfo && app.globalData.userInfo.status === 'approved') {
      wx.redirectTo({
        url: '/pages/home/home'
      });
    }
    // 清除无效的缓存（pending/rejected 状态）
    if (app.globalData.userInfo && app.globalData.userInfo.status !== 'approved') {
      app.clearUserInfo();
    }
  },

  // 微信一键登录（静默登录，不获取用户信息）
  onWechatLogin() {
    console.log('onWechatLogin 被触发');
    wx.showLoading({ title: '登录中...' });

    // 先调用 wx.login 获取 code
    wx.login({
      success: (loginRes) => {
        console.log('wx.login 成功, code:', loginRes.code);
        
        if (!loginRes.code) {
          wx.hideLoading();
          wx.showToast({
            title: '获取登录凭证失败',
            icon: 'none'
          });
          return;
        }

        // 调用云函数获取 openid
        wx.cloud.callFunction({
          name: 'login',
          data: {},
          success: (res) => {
            console.log('login 云函数返回:', res);
            const openid = res.result.openid;
            console.log('获取到 openid:', openid);

            if (!openid) {
              wx.hideLoading();
              wx.showToast({
                title: '获取用户标识失败',
                icon: 'none'
              });
              return;
            }

            // 查询用户是否已注册
            wx.cloud.callFunction({
              name: 'getUserInfo',
              data: {
                openid: openid
              },
              success: (userRes) => {
                console.log('getUserInfo 返回:', userRes);
                wx.hideLoading();

                if (userRes.result.code === 200 && userRes.result.data) {
                  // 用户已存在
                  const userData = userRes.result.data;

                  // 检查审核状态
                  if (userData.status === 'pending') {
                    wx.showModal({
                      title: '申请审核中',
                      content: '您的注册申请正在审核中，请耐心等待。审核结果将通过微信消息通知您。',
                      showCancel: false
                    });
                    return;
                  }

                  if (userData.status === 'rejected') {
                    wx.showModal({
                      title: '申请被拒绝',
                      content: '您的注册申请已被拒绝，请联系管理员。',
                      showCancel: false
                    });
                    return;
                  }

                  // 检查是否需要设置用户名
                  if (!userData.usernameSet) {
                    this.showSetUsernameDialog(openid, userData);
                  } else {
                    app.setUserInfo(userData, openid, userData.role === 'admin');
                    wx.showToast({
                      title: '登录成功',
                      icon: 'success'
                    });
                    wx.redirectTo({
                      url: '/pages/home/home'
                    });
                  }
                } else {
                  // 新用户注册 - 延迟执行确保 hideLoading 完成
                  console.log('用户不存在，准备显示注册弹窗');
                  setTimeout(() => {
                    this.showSetUsernameDialogForNewUser(openid);
                  }, 300);
                }
              },
              fail: (err) => {
                wx.hideLoading();
                console.error('getUserInfo 失败：', err);
                wx.showToast({
                  title: '获取用户信息失败',
                  icon: 'none'
                });
              }
            });
          },
          fail: (err) => {
            wx.hideLoading();
            console.error('login 云函数失败：', err);
            wx.showToast({
              title: '登录失败，请重试',
              icon: 'none'
            });
          }
        });
      },
      fail: (err) => {
        wx.hideLoading();
        console.error('wx.login 失败：', err);
        wx.showToast({
          title: '微信登录失败',
          icon: 'none'
        });
      }
    });
  },

  // 弹框要求设置用户名（已注册但未设置用户名）
  showSetUsernameDialog(openid, userData) {
    const self = this;
    this.showInput(
      '首次登录提示',
      '请设置您的用户名（3-20个字符）',
      '请输入用户名',
      (username) => {
        if (!username) {
          // 用户取消，跳转到首页
          app.setUserInfo(userData, openid, userData.role === 'admin');
          wx.redirectTo({
            url: '/pages/home/home'
          });
          return;
        }

        if (username.length < 3 || username.length > 20) {
          wx.showToast({
            title: '用户名长度应为3-20个字符',
            icon: 'none'
          });
          // 再次弹框
          self.showSetUsernameDialog(openid, userData);
          return;
        }

        wx.showLoading({ title: '设置中...' });

        wx.cloud.callFunction({
          name: 'updateUserInfo',
          data: {
            userId: userData._id,
            type: 'username',
            username: username
          }
        }).then(updateRes => {
          wx.hideLoading();

          if (updateRes.result.code === 200) {
            const updatedUserData = updateRes.result.data;
            app.setUserInfo(updatedUserData, openid, updatedUserData.role === 'admin');

            wx.showToast({
              title: '设置成功',
              icon: 'success'
            });

            wx.redirectTo({
              url: '/pages/home/home'
            });
          } else {
            wx.showToast({
              title: updateRes.result.message || '设置失败',
              icon: 'none'
            });
            // 再次弹框
            self.showSetUsernameDialog(openid, updateRes.result.data || userData);
          }
        }).catch(err => {
          wx.hideLoading();
          console.error('设置用户名失败：', err);
          wx.showToast({
            title: '设置失败，请重试',
            icon: 'none'
          });
        });
      }
    );
  },

  // 弹框要求设置用户名（新用户注册）
  showSetUsernameDialogForNewUser(openid) {
    const self = this;
    this.showInput(
      '欢迎使用',
      '请设置您的用户名（3-20个字符）',
      '请输入用户名',
      (username) => {
        if (!username) {
          // 用户取消，返回登录页
          wx.showToast({
            title: '请先设置用户名',
            icon: 'none'
          });
          return;
        }

        if (username.length < 3 || username.length > 20) {
          wx.showToast({
            title: '用户名长度应为3-20个字符',
            icon: 'none'
          });
          self.showSetUsernameDialogForNewUser(openid);
          return;
        }

        wx.showLoading({ title: '提交申请中...' });

        // 一键注册，改为提交审核申请
        const tempPassword = 'wx' + Date.now();

        // 获取 formId 用于发送模板消息
        wx.login({
          success: (loginRes) => {
            wx.cloud.callFunction({
              name: 'registerUser',
              data: {
                username: username,
                password: tempPassword,
                role: 'user',
                openid: openid,
                formId: loginRes.code
              }
            }).then(regRes => {
              wx.hideLoading();

              if (regRes.result.code === 200) {

                wx.showModal({
                  title: '申请已提交',
                  content: '您的注册申请已提交，请等待管理员审核。审核结果将通过微信消息通知您。',
                  showCancel: false,
                  success: () => {
                    // 返回登录页
                    wx.redirectTo({
                      url: '/pages/login/login'
                    });
                  }
                });
              } else {
                wx.showToast({
                  title: regRes.result.message || '提交失败',
                  icon: 'none'
                });
                self.showSetUsernameDialogForNewUser(openid);
              }
            }).catch(err => {
              wx.hideLoading();
              console.error('提交注册申请失败：', err);
              wx.showToast({
                title: '提交失败，请重试',
                icon: 'none'
              });
            });
          },
          fail: () => {
            wx.hideLoading();
            wx.showToast({
              title: '获取登录凭证失败',
              icon: 'none'
            });
          }
        });
      }
    );
  },

  // 显示自定义输入弹框
  showInput(title, desc, placeholder, callback) {
    this.setData({
      showInputModal: true,
      modalTitle: title,
      modalDesc: desc,
      modalPlaceholder: placeholder,
      modalIsPassword: false,
      modalInputValue: '',
      modalCallback: callback
    });
  },

  // 弹框输入事件
  onModalInput(e) {
    this.setData({
      modalInputValue: e.detail.value
    });
  },

  // 取消输入
  onCancelInput() {
    this.setData({
      showInputModal: false,
      modalInputValue: ''
    });
    if (this.data.modalCallback) {
      this.data.modalCallback(null);
    }
  },

  // 确认输入
  onConfirmInput(e) {
    const value = (this.data.modalInputValue || '').trim();

    this.setData({
      showInputModal: false,
      modalInputValue: ''
    });

    if (this.data.modalCallback) {
      this.data.modalCallback(value);
    }
  },

  // 显示邀请码输入弹窗
  onShowInvitationInput() {
    console.log('onShowInvitationInput called');
    wx.showLoading({ title: '请稍候...' });

    wx.cloud.callFunction({
      name: 'login',
      data: {}
    }).then(res => {
      wx.hideLoading();
      console.log('login result:', res);
      
      const result = res.result;
      if (!result) {
        console.error('login 返回结果为空');
        wx.showToast({ title: '获取用户信息失败', icon: 'none' });
        return;
      }
      
      const openid = result.openid;
      console.log('openid:', openid);
      
      if (!openid) {
        wx.showToast({
          title: '获取用户信息失败',
          icon: 'none'
        });
        return;
      }

      // login 云函数已返回 hasUser 状态
      if (result.hasUser) {
        wx.showToast({
          title: '您已注册，请直接登录',
          icon: 'none'
        });
        return;
      }

      // 显示邀请码弹窗
      console.log('显示弹窗，openidCache:', openid);
      this.setData({
        showInvitationModal: true,
        invitationCode: '',
        invitationUsername: '',
        openidCache: openid
      });
    }).catch(err => {
      wx.hideLoading();
      console.error('检查用户状态失败：', err);
      wx.showToast({
        title: '操作失败: ' + (err.message || '未知错误'),
        icon: 'none'
      });
    });
  },

  // 关闭邀请码弹窗
  onCloseInvitationModal() {
    console.log('onCloseInvitationModal called');
    try {
      this.setData({
        showInvitationModal: false,
        invitationCode: '',
        invitationUsername: '',
        openidCache: null
      });
      console.log('弹窗已关闭');
    } catch (err) {
      console.error('关闭弹窗失败：', err);
    }
  },

  // 邀请码输入
  onInvitationInput(e) {
    this.setData({
      invitationCode: e.detail.value.toUpperCase()
    });
  },

  // 用户名输入（邀请码注册）
  onUsernameInput(e) {
    this.setData({
      invitationUsername: e.detail.value
    });
  },

  // 提交邀请码注册
  onSubmitInvitation() {
    console.log('onSubmitInvitation called');
    const { invitationCode, invitationUsername, openidCache } = this.data;
    
    console.log('invitationCode:', invitationCode);
    console.log('invitationUsername:', invitationUsername);
    console.log('openidCache:', openidCache);

    // 校验邀请码
    if (!invitationCode || invitationCode.length !== 6) {
      wx.showToast({
        title: '请输入6位邀请码',
        icon: 'none'
      });
      return;
    }

    // 校验用户名
    if (!invitationUsername || invitationUsername.length < 3 || invitationUsername.length > 20) {
      wx.showToast({
        title: '用户名长度应为3-20个字符',
        icon: 'none'
      });
      return;
    }

    if (!openidCache) {
      wx.showToast({
        title: '用户信息过期，请重试',
        icon: 'none'
      });
      return;
    }

    wx.showLoading({ title: '注册中...' });

    wx.cloud.callFunction({
      name: 'useInvitationCode',
      data: {
        code: invitationCode,
        username: invitationUsername
      }
    }).then(res => {
      wx.hideLoading();
      console.log('useInvitationCode result:', res);

      if (res.result.code === 200) {
        // 注册成功，直接登录
        const userData = res.result.data;
        app.setUserInfo(userData, openidCache, true);

        wx.showToast({
          title: '注册成功',
          icon: 'success'
        });

        this.setData({ showInvitationModal: false });

        setTimeout(() => {
          wx.redirectTo({
            url: '/pages/home/home'
          });
        }, 1500);
      } else {
        wx.showToast({
          title: res.result.message || '注册失败',
          icon: 'none'
        });
      }
    }).catch(err => {
      wx.hideLoading();
      console.error('邀请码注册失败：', err);
      wx.showToast({
        title: '注册失败: ' + (err.message || '未知错误'),
        icon: 'none'
      });
    });
  }
});
