// pages/myStatistics/myStatistics.js
const app = getApp();

Page({
  data: {
    userInfo: {},
    overview: {
      practice: {},
      exam: {}
    },
    practiceHistory: [],
    examHistory: []
  },

  onLoad() {
    if (!app.globalData.userInfo) {
      wx.redirectTo({
        url: '/pages/login/login'
      });
      return;
    }
    this.setData({
      userInfo: app.globalData.userInfo
    });
    this.loadStatistics();
  },

  onShow() {
    if (app.globalData.userInfo) {
      this.loadStatistics();
    }
  },

  // 加载统计数据
  loadStatistics() {
    wx.showLoading({ title: '加载中...' });
    
    Promise.all([
      this.loadOverview(),
      this.loadHistory()
    ]).then(() => {
      wx.hideLoading();
    }).catch(err => {
      wx.hideLoading();
      console.error('加载失败：', err);
    });
  },

  // 加载概览数据
  loadOverview() {
    return wx.cloud.callFunction({
      name: 'getStatistics',
      data: {
        type: 'overview'
      }
    }).then(res => {
      if (res.result.code === 200) {
        this.setData({
          overview: res.result.data
        });
      }
    });
  },

  // 加载历史记录
  loadHistory() {
    return wx.cloud.callFunction({
      name: 'getStatistics',
      data: {
        type: 'history'
      }
    }).then(res => {
      if (res.result.code === 200) {
        // 分别处理练习和考试历史
        const practiceList = (res.result.practiceList || []).map(item => ({
          ...item,
          submitTimeStr: this.formatDateTime(item.submitTime)
        }));
        
        const examList = (res.result.examList || []).map(item => ({
          ...item,
          submitTimeStr: this.formatDateTime(item.submitTime)
        }));
        
        this.setData({
          practiceHistory: practiceList,
          examHistory: examList
        });
      } else if (res.result.code === 404) {
        this.setData({
          practiceHistory: [],
          examHistory: []
        });
      }
    });
  },

  // 格式化日期时间
  formatDateTime(date) {
    if (!date) return '';
    const d = new Date(date);
    const year = d.getFullYear();
    const month = d.getMonth() + 1;
    const day = d.getDate();
    const hours = d.getHours().toString().padStart(2, '0');
    const minutes = d.getMinutes().toString().padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}`;
  },

  // 查看答题详情
  onViewDetail(e) {
    const { id } = e.currentTarget.dataset;
    wx.navigateTo({
      url: `/pages/result/result?paperId=${id}`
    });
  }
});
