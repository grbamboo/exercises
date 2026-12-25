// pages/admin/invitationCode/invitationCode.js
const app = getApp();

Page({
  data: {
    currentTab: 'unused',  // unused | used
    unusedCodes: [],
    usedCodes: [],
    showGenerateModal: false
  },

  onLoad() {
    this.checkPermission();
  },

  onShow() {
    this.checkPermission();
    this.loadCodes();
  },

  // 检查主管理员权限
  checkPermission() {
    if (!app.globalData.isAdmin) {
      wx.showModal({
        title: '提示',
        content: '需要管理员权限才能访问此页面',
        showCancel: false,
        success: () => {
          wx.navigateBack();
        }
      });
      return;
    }

    if (app.globalData.userInfo.adminType !== 'main') {
      wx.showModal({
        title: '提示',
        content: '只有主管理员可以管理邀请码',
        showCancel: false,
        success: () => {
          wx.navigateBack();
        }
      });
      return;
    }

    this.setData({ isMainAdmin: true });
  },

  // 切换标签页
  switchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({ currentTab: tab });
  },

  // 加载邀请码列表
  loadCodes() {
    wx.cloud.callFunction({
      name: 'getInvitationCodes',
      data: {}
    }).then(res => {
      if (res.result.code === 200) {
        const codes = res.result.data;
        const unusedCodes = codes.filter(c => c.status === 'unused');
        const usedCodes = codes.filter(c => c.status === 'used');

        // 处理日期格式
        unusedCodes.forEach(c => {
          c.createdAtStr = this.formatDateTime(c.createdAt);
        });
        usedCodes.forEach(c => {
          c.usedAtStr = this.formatDateTime(c.usedAt);
          c.createdAtStr = this.formatDateTime(c.createdAt);
        });

        this.setData({
          unusedCodes: unusedCodes,
          usedCodes: usedCodes
        });
      } else {
        wx.showToast({
          title: res.result.message || '获取失败',
          icon: 'none'
        });
      }
    }).catch(err => {
      console.error('获取邀请码失败：', err);
      wx.showToast({
        title: '获取失败',
        icon: 'none'
      });
    });
  },

  // 显示生成邀请码弹窗
  onShowGenerateModal() {
    this.setData({
      showGenerateModal: true
    });
  },

  // 关闭弹窗
  onCloseModal() {
    this.setData({ showGenerateModal: false });
  },

  // 生成邀请码（主管理员邀请码不需要选择权限）
  onGenerateCode() {
    wx.showLoading({ title: '生成中...' });

    wx.cloud.callFunction({
      name: 'generateInvitationCode'
    }).then(res => {
      wx.hideLoading();

      if (res.result.code === 200) {
        wx.showToast({
          title: '生成成功',
          icon: 'success'
        });
        this.setData({ showGenerateModal: false });
        this.loadCodes();

        // 复制邀请码到剪贴板
        wx.setClipboardData({
          data: res.result.data.code,
          success: () => {
            wx.showToast({
              title: '已复制到剪贴板',
              icon: 'none'
            });
          }
        });
      } else {
        wx.showToast({
          title: res.result.message || '生成失败',
          icon: 'none'
        });
      }
    }).catch(err => {
      wx.hideLoading();
      console.error('生成邀请码失败：', err);
      wx.showToast({
        title: '生成失败',
        icon: 'none'
      });
    });
  },

  // 删除未使用的邀请码
  onDeleteCode(e) {
    const codeId = e.currentTarget.dataset.id;

    wx.showModal({
      title: '确认删除',
      content: '确定要删除该邀请码吗？删除后无法恢复',
      success: (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '删除中...' });

          wx.cloud.callFunction({
            name: 'deleteInvitationCode',
            data: { codeId }
          }).then(res => {
            wx.hideLoading();

            if (res.result.code === 200) {
              wx.showToast({
                title: '删除成功',
                icon: 'success'
              });
              this.loadCodes();
            } else {
              wx.showToast({
                title: res.result.message || '删除失败',
                icon: 'none'
              });
            }
          }).catch(err => {
            wx.hideLoading();
            console.error('删除邀请码失败：', err);
            wx.showToast({
              title: '删除失败',
              icon: 'none'
            });
          });
        }
      }
    });
  },

  // 复制邀请码
  onCopyCode(e) {
    const code = e.currentTarget.dataset.code;
    wx.setClipboardData({
      data: code,
      success: () => {
        wx.showToast({
          title: '已复制',
          icon: 'success'
        });
      }
    });
  },

  // 格式化日期时间
  formatDateTime(date) {
    if (!date) return '';
    const d = new Date(date);
    const year = d.getFullYear();
    const month = (d.getMonth() + 1).toString().padStart(2, '0');
    const day = d.getDate().toString().padStart(2, '0');
    const hours = d.getHours().toString().padStart(2, '0');
    const minutes = d.getMinutes().toString().padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}`;
  }
});
