// pages/admin/addUser/addUser.js
Page({
  data: {
    username: '',
    password: '',
    role: 'user',
    loading: false
  },

  onUsernameInput(e) {
    this.setData({
      username: e.detail.value
    });
  },

  onPasswordInput(e) {
    this.setData({
      password: e.detail.value
    });
  },

  onRoleChange(e) {
    this.setData({
      role: e.detail.value
    });
  },

  onSubmit() {
    console.log('========== onSubmit 开始 ==========');
    const { username, password, role } = this.data;
    console.log('1. 提交参数:', JSON.stringify({ username, password, role }));

    if (!username) {
      console.log('2. 用户名为空');
      wx.showToast({
        title: '请输入用户名',
        icon: 'none'
      });
      return;
    }

    if (username.length < 3 || username.length > 20) {
      console.log('3. 用户名长度不符合');
      wx.showToast({
        title: '用户名长度应为3-20个字符',
        icon: 'none'
      });
      return;
    }

    if (!password) {
      console.log('4. 密码为空');
      wx.showToast({
        title: '请输入密码',
        icon: 'none'
      });
      return;
    }

    if (password.length < 6) {
      console.log('5. 密码长度不足');
      wx.showToast({
        title: '密码长度不能少于6个字符',
        icon: 'none'
      });
      return;
    }

    console.log('6. 参数校验通过，开始调用云函数...');
    this.setData({ loading: true });

    wx.cloud.callFunction({
      name: 'addUser',
      data: {
        username: username,
        password: password,
        role: role
      }
    }).then(res => {
      console.log('7. 云函数返回:', JSON.stringify(res));
      console.log('8. 返回结果码:', res.result.code);
      console.log('9. 返回消息:', res.result.message);
      
      if (res.result.code === 200) {
        console.log('10. 添加成功');
        wx.showToast({
          title: '添加成功',
          icon: 'success',
          duration: 1500
        });

        setTimeout(() => {
          wx.navigateBack();
        }, 1500);
      } else {
        console.log('11. 添加失败:', res.result.message);
        wx.showToast({
          title: res.result.message || '添加失败',
          icon: 'none'
        });
      }
    }).catch(err => {
      console.error('12. 云函数调用失败：', err);
      wx.showToast({
        title: '添加失败，请重试',
        icon: 'none'
      });
    }).finally(() => {
      this.setData({ loading: false });
      console.log('========== onSubmit 结束 ==========');
    });
  }
});
