// pages/home/home.js
const app = getApp();

Page({
  data: {
    userInfo: {},
    isAdmin: false,
    isMainAdmin: false,  // 主管理员标识
    permissions: {},    // 权限配置
    statistics: {},
    questionBanks: [],
    recentPapers: []
  },

  onLoad() {
    // 检查登录状态
    if (!app.globalData.userInfo) {
      wx.redirectTo({
        url: '/pages/login/login'
      });
      return;
    }

    this.setData({
      userInfo: app.globalData.userInfo,
      isAdmin: app.globalData.isAdmin,
      isMainAdmin: app.globalData.userInfo.adminType === 'main',
      permissions: app.globalData.userInfo.permissions || {}
    });

    // 加载数据
    this.loadData();
  },

  onShow() {
    // 页面显示时重新加载数据
    if (app.globalData.userInfo) {
      this.loadData();
    }
  },

  // 加载数据
  loadData() {
    this.loadStatistics();
    this.loadQuestionBanks();
    this.loadRecentPapers();
  },

  // 加载统计数据
  loadStatistics() {
    wx.cloud.callFunction({
      name: 'getStatistics',
      data: {
        type: 'overview'
      }
    }).then(res => {
      if (res.result.code === 200) {
        // 确保数据结构完整
        const data = res.result.data;
        if (!data.practice) {
          data.practice = { count: 0, accuracy: 0, totalQuestions: 0, avgScore: 0 };
        }
        if (!data.exam) {
          data.exam = { count: 0, accuracy: 0, totalQuestions: 0, avgScore: 0 };
        }
        this.setData({
          statistics: data
        });
      }
    }).catch(err => {
      console.error('加载统计数据失败：', err);
    });
  },

  // 加载题库列表
  loadQuestionBanks() {
    wx.cloud.callFunction({
      name: 'getQuestions',
      data: {
        action: 'banks'
      }
    }).then(res => {
      if (res.result.code === 200) {
        this.setData({
          questionBanks: res.result.data
        });
      }
    }).catch(err => {
      console.error('加载题库列表失败：', err);
    });
  },

  // 加载最近练习记录
  loadRecentPapers() {
    const db = wx.cloud.database();
    const _ = db.command;

    db.collection('papers')
      .where({
        openid: app.globalData.openid,
        status: 'completed'
      })
      .orderBy('submitTime', 'desc')
      .limit(5)
      .get()
      .then(res => {
        const papers = res.data.map(paper => ({
          ...paper,
          submitTime: this.formatTime(paper.submitTime)
        }));

        this.setData({
          recentPapers: papers
        });
      })
      .catch(err => {
        console.error('加载最近练习失败：', err);
      });
  },

  // 点击题库
  onBankTap(e) {
    const dataset = e.currentTarget.dataset;
    const id = dataset.id;
    const name = dataset.name;
    
    console.log('点击题库:', dataset);
    
    if (!id) {
      console.error('题库ID为空', dataset);
      wx.showToast({
        title: '题库ID无效',
        icon: 'none'
      });
      return;
    }
    
    const url = `/pages/practice/practice?bankId=${id}&bankName=${encodeURIComponent(name)}`;
    console.log('跳转URL:', url);
    
    wx.navigateTo({
      url: url,
      fail: (err) => {
        console.error('跳转失败:', err);
        wx.showToast({
          title: '页面跳转失败',
          icon: 'none'
        });
      }
    });
  },

  // 点击试卷记录
  onPaperTap(e) {
    const { id } = e.currentTarget.dataset;
    wx.navigateTo({
      url: `/pages/result/result?paperId=${id}`
    });
  },

  // 退出登录
  onLogout() {
    wx.showModal({
      title: '提示',
      content: '确定要退出登录吗？',
      success: (res) => {
        if (res.confirm) {
          app.clearUserInfo();
          wx.redirectTo({
            url: '/pages/login/login'
          });
        }
      }
    });
  },

  // 跳转管理页面
  goToAdmin(e) {
    const type = e.currentTarget.dataset.type;
    if (type === 'users') {
      // 跳转到用户管理
      wx.navigateTo({
        url: '/pages/admin/userManage'
      });
    } else if (type === 'questions') {
      // 跳转到题库管理
      wx.navigateTo({
        url: '/pages/admin/questionManage/questionManage'
      });
    } else if (type === 'statistics') {
      // 跳转到统计报表（管理员视图）
      wx.navigateTo({
        url: '/pages/admin/statistics/statistics'
      });
    } else if (type === 'invitation') {
      // 跳转到邀请码管理（仅主管理员）
      wx.navigateTo({
        url: '/pages/admin/invitationCode/invitationCode'
      });
    }
  },

  // 查看我的统计（普通用户）
  goToMyStatistics() {
    wx.navigateTo({
      url: '/pages/myStatistics/myStatistics'
    });
  },

  // 导出数据（管理员）
  onExportData() {
    // 检查导出数据权限
    if (!app.checkPermission('exportData')) {
      wx.showToast({
        title: '您没有导出数据权限',
        icon: 'none'
      });
      return;
    }

    wx.showModal({
      title: '导出数据',
      content: '确定要导出所有统计数据为CSV吗？',
      success: (res) => {
        if (res.confirm) {
          this.exportToCSV();
        }
      }
    });
  },

  // 导出为CSV（明细数据：每次练习/考试一条记录）
  exportToCSV() {
    wx.showLoading({ title: '正在导出...' });

    // 第1步：获取用户列表（用于关联openid和用户名）
    wx.cloud.callFunction({
      name: 'getStatistics',
      data: {
        type: 'userlist'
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

      // 第2步：获取所有练习/考试明细（从papers集合）
      return wx.cloud.callFunction({
        name: 'getStatistics',
        data: {
          type: 'history'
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

        // 构建CSV表头
        const headers = ['用户名', '类型', '日期时间', '题目数量', '正确题数', '得分', '正确率(%)', '用时(秒)'];

        // 生成CSV行（每条记录一行）
        const rows = papers.map(paper => {
          const username = userMap[paper.openid] || '未知';
          const type = paper.mode === 'exam' ? '考试' : '练习';
          const dateTime = paper.submitTime
            ? this.formatTime(new Date(paper.submitTime))
            : '-';
          const questionCount = paper.questionCount || 0;
          const correctCount = paper.correctCount || 0;
          const score = paper.score || 0;
          const accuracy = questionCount > 0
            ? Math.round((correctCount / questionCount) * 100)
            : 0;
          const duration = paper.duration || 0;

          return [
            username,
            type,
            dateTime,
            questionCount,
            correctCount,
            score,
            accuracy,
            duration
          ];
        });

        // 添加汇总行（按类型统计）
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

        // 写入本地文件（带BOM确保Excel正确识别中文）
        const fileManager = wx.getFileSystemManager();
        const filePath = `${wx.env.USER_DATA_PATH}/statistics_export_${Date.now()}.csv`;
        const bom = '\ufeff';

        fileManager.writeFile({
          filePath: filePath,
          data: bom + csvContent,
          encoding: 'utf-8',
          success: () => {
            wx.hideLoading();
            wx.showToast({
              title: '导出成功',
              icon: 'success'
            });
            // 使用统一的保存/打开方法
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
  },

  // 格式化时间
  formatTime(date) {
    const d = new Date(date);
    const year = d.getFullYear();
    const month = d.getMonth() + 1;
    const day = d.getDate();
    const hour = d.getHours();
    const minute = d.getMinutes();

    return `${year}-${month}-${day} ${hour}:${minute < 10 ? '0' + minute : minute}`;
  },

  // 跳转到个人中心
  goToProfile() {
    wx.navigateTo({
      url: '/pages/profile/profile'
    });
  }
});
