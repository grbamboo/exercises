// pages/register/register.js
const app = getApp();

Page({
  data: {
    username: '',
    password: '',
    confirmPassword: '',
    loading: false
  },

  onLoad(options) {
    // 如果是从微信登录跳转过来的
    if (options.openid) {
      this.openid = options.openid;
    }
  },

  // 用户名输入
  onUsernameInput(e) {
    this.setData({
      username: e.detail.value
    });
  },

  // 密码输入
  onPasswordInput(e) {
    this.setData({
      password: e.detail.value
    });
  },

  // 确认密码输入
  onConfirmPasswordInput(e) {
    this.setData({
      confirmPassword: e.detail.value
    });
  },

  // 注册
  onRegister() {
    const { username, password, confirmPassword } = this.data;

    // 参数校验
    if (!username) {
      wx.showToast({
        title: '请输入用户名',
        icon: 'none'
      });
      return;
    }

    if (username.length < 3 || username.length > 20) {
      wx.showToast({
        title: '用户名长度应为3-20个字符',
        icon: 'none'
      });
      return;
    }

    if (!password) {
      wx.showToast({
        title: '请输入密码',
        icon: 'none'
      });
      return;
    }

    if (password.length < 6) {
      wx.showToast({
        title: '密码长度不能少于6个字符',
        icon: 'none'
      });
      return;
    }

    if (password !== confirmPassword) {
      wx.showToast({
        title: '两次输入的密码不一致',
        icon: 'none'
      });
      return;
    }

    this.setData({ loading: true });

    // 调用云函数注册
    wx.cloud.callFunction({
      name: 'registerUser',
      data: {
        username: username,
        password: password,
        role: 'user'
      }
    }).then(res => {
      if (res.result.code === 200) {
        const userInfo = res.result.data;

        wx.showToast({
          title: '注册成功',
          icon: 'success',
          duration: 1500
        });

        // 保存用户信息
        app.setUserInfo(userInfo, this.openid || '', false);

        // 跳转到首页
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
      console.error('注册失败：', err);
      wx.showToast({
        title: '注册失败，请重试',
        icon: 'none'
      });
    }).finally(() => {
      this.setData({ loading: false });
    });
  },

  // 返回登录
  onBack() {
    wx.navigateBack();
  }
});
