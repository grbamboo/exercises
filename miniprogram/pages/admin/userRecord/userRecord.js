// pages/admin/userRecord/userRecord.js
const app = getApp();

Page({
  data: {
    userId: '',
    username: '',
    tabIndex: 0, // 0-练习记录, 1-考试记录
    practiceList: [],
    examList: [],
    loading: false
  },

  onLoad(options) {
    console.log('userRecord 页面参数:', options);
    
    const { openid, username } = options;
    
    if (!openid) {
      wx.showToast({
        title: '参数错误：缺少用户ID',
        icon: 'none'
      });
      setTimeout(() => {
        wx.navigateBack();
      }, 1500);
      return;
    }

    this.setData({
      openid: openid,
      username: decodeURIComponent(username || '用户')
    });

    this.loadRecords();
  },

  onShow() {
    if (this.data.openid) {
      this.loadRecords();
    }
  },

  // 切换标签
  onTabChange(e) {
    this.setData({
      tabIndex: parseInt(e.currentTarget.dataset.index)
    });
  },

  // 加载用户记录
  loadRecords() {
    wx.showLoading({ title: '加载中...' });
    this.setData({ loading: true });

    wx.cloud.callFunction({
      name: 'getUserRecords',
      data: {
        openid: this.data.openid
      }
    }).then(res => {
      wx.hideLoading();
      this.setData({ loading: false });

      if (res.result.code === 200) {
        // 处理记录列表，添加显示格式
        const practiceList = (res.result.practiceList || []).map(item => ({
          ...item,
          submitTimeStr: this.formatDateTime(item.submitTime),
          accuracy: item.totalQuestions > 0
            ? Math.round((item.correctCount / item.totalQuestions) * 100)
            : 0,
          durationStr: this.formatDuration(item.duration || 0)
        }));

        const examList = (res.result.examList || []).map(item => ({
          ...item,
          submitTimeStr: this.formatDateTime(item.submitTime),
          accuracy: item.totalQuestions > 0
            ? Math.round((item.correctCount / item.totalQuestions) * 100)
            : 0,
          durationStr: this.formatDuration(item.duration || 0)
        }));

        this.setData({
          practiceList: practiceList,
          examList: examList
        });
      } else if (res.result.code === 404) {
        this.setData({
          practiceList: [],
          examList: []
        });
      } else {
        wx.showToast({
          title: res.result.message || '加载失败',
          icon: 'none'
        });
      }
    }).catch(err => {
      wx.hideLoading();
      this.setData({ loading: false });
      console.error('加载用户记录失败：', err);
      wx.showToast({
        title: '加载失败，请重试',
        icon: 'none'
      });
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
  },

  // 格式化时长
  formatDuration(seconds) {
    if (!seconds) return '0秒';
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;

    if (minutes > 0) {
      return `${minutes}分${secs}秒`;
    } else {
      return `${secs}秒`;
    }
  },

  // 下拉刷新
  onPullDownRefresh() {
    this.loadRecords();
    wx.stopPullDownRefresh();
  },

  // 查看答题详情
  onViewDetail(e) {
    const { paperid } = e.currentTarget.dataset;
    wx.redirectTo({
      url: `/pages/result/result?paperId=${paperid}`
    });
  }
});
