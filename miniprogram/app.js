// app.js
App({
  globalData: {
    userInfo: null,
    openid: null,
    isAdmin: false
  },

  // 权限验证函数
  // module: 'userManagement' | 'questionManagement' | 'statistics' | 'exportData'
  checkPermission(module) {
    const userInfo = this.globalData.userInfo;
    if (!userInfo) return false;

    // 主管理员拥有所有权限
    if (userInfo.adminType === 'main') return true;

    // 子管理员根据权限配置判断
    if (userInfo.adminType === 'sub' && userInfo.permissions) {
      return !!userInfo.permissions[module];
    }

    // 普通管理员（无adminType字段）默认拥有所有权限（兼容旧代码）
    if (userInfo.role === 'admin' && !userInfo.adminType) return true;

    return false;
  },

  /**
   * 统一文件保存/打开方法
   * PC端（Windows/Mac/开发者工具）：弹出保存对话框，让用户选择保存位置
   * 手机端（iOS/Android）：使用 openDocument 打开预览
   * @param {string} filePath - 本地文件路径
   * @param {string} fileType - 文件类型（如 'xlsx'）
   * @param {string} successMsg - 成功提示文字
   */
  saveOrOpenFile(filePath, fileType = 'xlsx', successMsg = '操作成功') {
    const platform = wx.getDeviceInfo().platform;
    // PC端平台：devtools(开发者工具), windows, mac
    const isPC = platform === 'devtools' || platform === 'windows' || platform === 'mac';

    if (isPC) {
      // PC端：弹出系统保存对话框，让用户选择保存位置
      wx.saveFileToDisk({
        filePath: filePath,
        success: () => {
          wx.showToast({ title: successMsg, icon: 'success' });
        },
        fail: (err) => {
          console.error('保存失败：', err);
          if (err.errMsg && err.errMsg.includes('cancel')) {
            // 用户取消，不做处理
          } else {
            wx.showToast({ title: '保存失败', icon: 'none' });
          }
        }
      });
    } else {
      // 手机端：直接打开预览
      wx.openDocument({
        filePath: filePath,
        fileType: fileType,
        showMenu: true,
        success: () => {
          wx.showToast({ title: '文件已打开', icon: 'success' });
        },
        fail: (err) => {
          console.error('打开文件失败：', err);
          wx.showToast({ title: '打开失败', icon: 'none' });
        }
      });
    }
  },

  onLaunch() {
    // 初始化云开发环境
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
    } else {
      wx.cloud.init({
        env: 'cloud1-9g0dohr7816228a7',
        traceUser: true,
        appid: 'wx43382ba82c2548f9'
      });
    }

    // 检查登录状态
    this.checkLogin();
  },

  // 检查登录状态
  checkLogin() {
    let userInfo = wx.getStorageSync('userInfo');
    let openid = wx.getStorageSync('openid');
    let isAdmin = wx.getStorageSync('isAdmin');

    console.log('========== checkLogin ==========');
    console.log('userInfo:', JSON.stringify(userInfo));
    console.log('openid:', openid);
    console.log('isAdmin:', isAdmin);

    // wx.getStorageSync 在 key 不存在时返回 ''（空字符串），需要判断
    if (userInfo && typeof userInfo === 'object' && openid) {
      // 检查用户状态，pending/rejected 用户不能自动登录
      if (userInfo.status === 'pending' || userInfo.status === 'rejected') {
        console.log('用户状态为', userInfo.status, '，清除无效缓存');
        wx.removeStorageSync('userInfo');
        wx.removeStorageSync('openid');
        wx.removeStorageSync('isAdmin');
        this.globalData.userInfo = null;
        this.globalData.openid = null;
        this.globalData.isAdmin = false;
      } else {
        // 从数据库重新查询最新用户信息（包含 adminType 和 permissions）
        this.refreshUserInfo(openid).then(freshUserInfo => {
          if (freshUserInfo) {
            userInfo = freshUserInfo;
            isAdmin = freshUserInfo.role === 'admin';
            // 更新缓存
            wx.setStorageSync('userInfo', userInfo);
            wx.setStorageSync('isAdmin', isAdmin);
          }
        }).finally(() => {
          this.globalData.userInfo = userInfo;
          this.globalData.openid = openid;
          this.globalData.isAdmin = isAdmin || false;
          console.log('globalData.isAdmin 设置为:', this.globalData.isAdmin);
        });
      }
    } else {
      // 缓存不存在或无效，清除异常数据
      console.log('未检测到有效登录缓存，跳转登录页');
      wx.removeStorageSync('userInfo');
      wx.removeStorageSync('openid');
      wx.removeStorageSync('isAdmin');
      this.globalData.userInfo = null;
      this.globalData.openid = null;
      this.globalData.isAdmin = false;
    }
    console.log('================================');
  },

  // 从数据库刷新用户信息
  refreshUserInfo(openid) {
    return wx.cloud.database().collection('users')
      .where({ openid: openid })
      .get()
      .then(res => {
        if (res.data && res.data.length > 0) {
          console.log('刷新用户信息成功:', JSON.stringify(res.data[0]));
          return res.data[0];
        }
        return null;
      })
      .catch(err => {
        console.error('刷新用户信息失败:', err);
        return null;
      });
  },

  // 设置用户信息
  setUserInfo(userInfo, openid, isAdmin) {
    console.log('========== setUserInfo ==========');
    console.log('设置 isAdmin:', isAdmin);

    this.globalData.userInfo = userInfo;
    this.globalData.openid = openid;
    this.globalData.isAdmin = isAdmin || false;

    // 持久化存储
    wx.setStorageSync('userInfo', userInfo);
    wx.setStorageSync('openid', openid);
    wx.setStorageSync('isAdmin', isAdmin || false);

    console.log('设置后 globalData.isAdmin:', this.globalData.isAdmin);
    console.log('================================');
  },

  // 清除登录状态
  clearUserInfo() {
    this.globalData.userInfo = null;
    this.globalData.openid = null;
    this.globalData.isAdmin = false;

    wx.removeStorageSync('userInfo');
    wx.removeStorageSync('openid');
    wx.removeStorageSync('isAdmin');
  }
});
