// pages/admin/statistics/statistics.js
const app = getApp();

Page({
  data: {
    overview: {},
    dailyStats: [],
    userList: [],
    startDate: '',
    endDate: ''
  },

  onLoad(options) {
    // 检查管理员权限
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

    // 检查统计报表权限（子管理员需要）
    if (!app.checkPermission('statistics')) {
      wx.showModal({
        title: '提示',
        content: '您没有统计报表权限',
        showCancel: false,
        success: () => {
          wx.navigateBack();
        }
      });
      return;
    }

    this.loadData();
  },

  // 开始日期选择
  onStartDateChange(e) {
    this.setData({
      startDate: e.detail.value
    });
  },

  // 结束日期选择
  onEndDateChange(e) {
    this.setData({
      endDate: e.detail.value
    });
  },

  // 查询按钮
  onQuery() {
    const { startDate, endDate } = this.data;
    if (startDate && endDate && new Date(startDate) > new Date(endDate)) {
      wx.showToast({
        title: '开始日期不能晚于结束日期',
        icon: 'none'
      });
      return;
    }
    this.loadData();
  },

  // 重置日期
  onResetDate() {
    this.setData({
      startDate: '',
      endDate: ''
    }, () => {
      this.loadData();
    });
  },

  onShow() {
    // 页面显示时刷新数据
    if (app.globalData.isAdmin) {
      this.loadData();
    }
  },

  // 加载所有数据
  loadData() {
    wx.showLoading({ title: '加载中...' });
    Promise.all([
      this.loadOverview(),
      this.loadDailyStats(),
      this.loadUserList()
    ]).then(() => {
      wx.hideLoading();
    }).catch(() => {
      wx.hideLoading();
    });
  },

  // 加载用户列表
  loadUserList() {
    const { startDate, endDate } = this.data;
    return wx.cloud.callFunction({
      name: 'getStatistics',
      data: {
        type: 'userlist',
        startDate: startDate || null,
        endDate: endDate || null
      }
    }).then(res => {
      console.log('loadUserList 返回数据:', JSON.stringify(res.result));
      if (res.result.code === 200) {
        console.log('用户列表数据:', res.result.data);
        this.setData({
          userList: res.result.data
        });
      }
    });
  },

  // 加载概览数据
  loadOverview() {
    const { startDate, endDate } = this.data;
    wx.cloud.callFunction({
      name: 'getStatistics',
      data: {
        type: 'overview',
        startDate: startDate || null,
        endDate: endDate || null
      }
    }).then(res => {
      if (res.result.code === 200) {
        this.setData({
          overview: res.result.data
        });
      } else {
        console.error('获取概览失败：', res.result.message);
      }
    }).catch(err => {
      console.error('加载概览数据失败：', err);
    });
  },

  // 加载每日统计数据
  loadDailyStats() {
    const { startDate, endDate } = this.data;
    wx.cloud.callFunction({
      name: 'getStatistics',
      data: {
        type: 'daily',
        startDate: startDate || null,
        endDate: endDate || null
      }
    }).then(res => {
      if (res.result.code === 200) {
        // 只取最近7天数据用于图表展示
        const last7Days = res.result.data.slice(-7);
        const stats = last7Days.map(item => ({
          date: this.formatDate(item.date),
          totalQuestions: item.totalQuestions || 0,
          correctQuestions: item.correctQuestions || 0,
          accuracy: item.totalQuestions > 0
            ? Math.round((item.correctQuestions / item.totalQuestions) * 100)
            : 0
        }));

        this.setData({
          dailyStats: stats
        });
      } else {
        console.error('获取每日统计失败：', res.result.message);
      }
    }).catch(err => {
      console.error('加载每日统计失败：', err);
    });
  },

  // 点击用户跳转到详情页
  onUserTap(e) {
    const dataset = e.currentTarget.dataset;
    const openid = dataset.openid;
    const username = dataset.username;
    console.log('点击用户，dataset:', dataset);
    console.log('openid:', openid, 'username:', username);
    
    if (!openid) {
      wx.showToast({
        title: '用户ID无效',
        icon: 'none'
      });
      return;
    }
    
    wx.redirectTo({
      url: `/pages/admin/userRecord/userRecord?openid=${openid}&username=${encodeURIComponent(username)}`
    });
  },

  // 格式化日期（短格式：月-日）
  formatDate(date) {
    if (!date) return '';
    const d = new Date(date);
    const month = d.getMonth() + 1;
    const day = d.getDate();
    return `${month}-${day}`;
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

  // 下拉刷新
  onPullDownRefresh() {
    this.loadData();
    wx.stopPullDownRefresh();
  },

  // 导出数据
  onExportData() {
    const that = this;
    wx.showModal({
      title: '导出数据',
      content: '确定要导出所有统计数据为Excel吗？',
      success: (res) => {
        if (res.confirm) {
          that.exportToExcel();
        }
      }
    });
  },

  // 导出数据为CSV（明细：每次练习/考试一条记录）
  exportToExcel() {
    wx.showLoading({ title: '正在导出...' });

    const { startDate, endDate } = this.data;

    // 第1步：获取用户列表
    wx.cloud.callFunction({
      name: 'getStatistics',
      data: {
        type: 'userlist',
        startDate: startDate || null,
        endDate: endDate || null
      }
    }).then(userRes => {
      if (userRes.result.code !== 200 || !userRes.result.data) {
        wx.hideLoading();
        wx.showToast({
          title: '暂无数据可导出',
          icon: 'none'
        });
        return;
      }

      // 构建 openid -> username 映射
      const userMap = {};
      userRes.result.data.forEach(user => {
        userMap[user.openid] = user.username || user.nickname || '未知';
      });

      // 第2步：获取所有练习/考试明细
      return wx.cloud.callFunction({
        name: 'getStatistics',
        data: {
          type: 'history',
          startDate: startDate || null,
          endDate: endDate || null
        }
      }).then(historyRes => {
        if (historyRes.result.code !== 200 || !historyRes.result.data || historyRes.result.data.length === 0) {
          wx.hideLoading();
          wx.showToast({
            title: '暂无练习/考试记录',
            icon: 'none'
          });
          return;
        }

        const papers = historyRes.result.data;

        // 按时间排序（最新的在前）
        papers.sort((a, b) => new Date(b.submitTime) - new Date(a.submitTime));

        // CSV表头
        const headers = ['用户名', '类型', '日期时间', '题目数量', '正确题数', '得分', '正确率(%)', '用时(秒)'];

        // 生成CSV行
        const rows = papers.map(paper => {
          const username = userMap[paper.openid] || '未知';
          const type = paper.mode === 'exam' ? '考试' : '练习';
          const dateTime = paper.submitTime
            ? this.formatDateTime(new Date(paper.submitTime))
            : '-';
          const questionCount = paper.questionCount || 0;
          const correctCount = paper.correctCount || 0;
          const score = paper.score || 0;
          const accuracy = questionCount > 0
            ? Math.round((correctCount / questionCount) * 100)
            : 0;
          const duration = paper.duration || 0;

          return [username, type, dateTime, questionCount, correctCount, score, accuracy, duration];
        });

        // 添加汇总行
        const practiceRecords = papers.filter(p => p.mode === 'practice');
        const examRecords = papers.filter(p => p.mode === 'exam');

        const practiceQuestionCount = practiceRecords.reduce((sum, p) => sum + (p.questionCount || 0), 0);
        const practiceCorrectCount = practiceRecords.reduce((sum, p) => sum + (p.correctCount || 0), 0);
        const practiceScoreSum = practiceRecords.reduce((sum, p) => sum + (p.score || 0), 0);
        const practiceAvgScore = practiceRecords.length > 0
          ? Math.round(practiceScoreSum / practiceRecords.length)
          : 0;
        const practiceAccuracy = practiceQuestionCount > 0
          ? Math.round((practiceCorrectCount / practiceQuestionCount) * 100)
          : 0;

        const examQuestionCount = examRecords.reduce((sum, p) => sum + (p.questionCount || 0), 0);
        const examCorrectCount = examRecords.reduce((sum, p) => sum + (p.correctCount || 0), 0);
        const examScoreSum = examRecords.reduce((sum, p) => sum + (p.score || 0), 0);
        const examAvgScore = examRecords.length > 0
          ? Math.round(examScoreSum / examRecords.length)
          : 0;
        const examAccuracy = examQuestionCount > 0
          ? Math.round((examCorrectCount / examQuestionCount) * 100)
          : 0;

        rows.push(['', '', '', '', '', '', '', '']);
        rows.push(['练习汇总', '-', '-', practiceQuestionCount, practiceCorrectCount, practiceAvgScore, practiceAccuracy, '-']);
        rows.push(['考试汇总', '-', '-', examQuestionCount, examCorrectCount, examAvgScore, examAccuracy, '-']);

        // 组装CSV内容
        const csvContent = [headers, ...rows]
          .map(row => row.join(','))
          .join('\n');

        // 写入本地文件
        const fileManager = wx.getFileSystemManager();
        const dateSuffix = startDate && endDate ? `_${startDate}_${endDate}` : '';
        const filePath = `${wx.env.USER_DATA_PATH}/statistics_export${dateSuffix}_${Date.now()}.csv`;
        const bom = '\ufeff';

        fileManager.writeFile({
          filePath: filePath,
          data: bom + csvContent,
          encoding: 'utf-8',
          success: () => {
            wx.hideLoading();
            app.saveOrOpenFile(filePath, 'csv', '导出成功');
          },
          fail: (err) => {
            wx.hideLoading();
            console.error('生成导出文件失败：', err);
            wx.showToast({
              title: '导出失败',
              icon: 'none'
            });
          }
        });
      });
    }).catch(err => {
      wx.hideLoading();
      console.error('导出失败：', err);
      wx.showToast({
        title: '导出失败，请重试',
        icon: 'none'
      });
    });
  }
});
