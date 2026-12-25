// pages/result/result.js
Page({
  data: {
    paperId: '',
    score: 0,
    correctCount: 0,
    totalQuestions: 0,
    accuracy: 0,
    duration: 0,
    durationText: '',
    answerDetails: [],
    showAnswers: false
  },

  onLoad(options) {
    const { paperId } = options;
    if (paperId) {
      this.setData({ paperId: paperId });
      this.loadPaperResult();
    } else {
      wx.showToast({
        title: '参数错误',
        icon: 'none'
      });
      setTimeout(() => {
        wx.navigateBack();
      }, 1500);
    }
  },

  // 加载试卷结果
  loadPaperResult() {
    wx.showLoading({ title: '加载中...' });

    wx.cloud.callFunction({
      name: 'getAnswerDetails',
      data: {
        paperId: this.data.paperId
      }
    }).then(res => {
      wx.hideLoading();

      if (res.result.code === 200) {
        const paper = res.result.data;
        this.setData({
          score: paper.score || 0,
          correctCount: paper.correctCount || 0,
          totalQuestions: paper.questionCount || 0,
          accuracy: Math.round((paper.correctCount / paper.questionCount) * 100) || 0,
          duration: paper.duration || 0,
          durationText: this.formatDuration(paper.duration || 0),
          answerDetails: paper.answerDetails || []
        });
      } else {
        wx.showToast({
          title: res.result.message || '加载失败',
          icon: 'none'
        });
      }
    }).catch(err => {
      wx.hideLoading();
      console.error('加载试卷结果失败：', err);
      wx.showToast({
        title: '加载失败，请重试',
        icon: 'none'
      });
    });
  },

  // 返回首页
  onBackHome() {
    wx.redirectTo({
      url: '/pages/home/home'
    });
  },

  // 查看答案
  onViewAnswers() {
    this.setData({
      showAnswers: !this.data.showAnswers
    });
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

  // 获取题目类型名称
  getTypeName(type) {
    const typeMap = {
      'single': '单选',
      'multiple': '多选',
      'fill': '填空',
      'judge': '判断',
      'essay': '简答'
    };
    return typeMap[type] || '未知';
  }
});
