// pages/practice/practice.js
const app = getApp();

Page({
  data: {
    bankId: '',
    bankName: '',
    questionCount: 10,
    typeOptions: [
      { name: '全部', value: null },
      { name: '单选题', value: 'single' },
      { name: '多选题', value: 'multiple' },
      { name: '填空题', value: 'fill' },
      { name: '判断题', value: 'judge' },
      { name: '简答题', value: 'essay' }
    ],
    typeIndex: 0,
    mode: 'practice',
    loading: false,
    paperId: '',
    questions: [],
    currentIndex: 0,
    answers: {},
    selectedIndex: 0, // 当前题目选中的选项索引（从1开始，0表示未选中）
    selectedOptions: [], // 多选时选中的选项
    currentAnswer: '',
    showAnswer: false,
    timer: '00:00',
    timerInterval: null,
    fillAnswers: [],      // 填空题每个空的答案
    fillCorrectArr: []   // 填空题每个空的正确状态
  },

  onLoad(options) {
    console.log('practice页面参数:', options);
    
    const bankId = options.bankId;
    const bankName = options.bankName ? decodeURIComponent(options.bankName) : '';
    
    console.log('bankId:', bankId, 'bankName:', bankName);
    
    if (bankId) {
      this.setData({
        bankId: bankId,
        bankName: bankName
      });
    } else {
      wx.showToast({
        title: '题库ID不能为空',
        icon: 'none'
      });
      console.error('bankId为空，参数:', options);
    }
  },

  onUnload() {
    // 清除定时器
    if (this.data.timerInterval) {
      clearInterval(this.data.timerInterval);
    }
  },

  // 题目数量控制
  onDecrease() {
    if (this.data.questionCount > 1) {
      this.setData({
        questionCount: this.data.questionCount - 1
      });
    }
  },

  onIncrease() {
    if (this.data.questionCount < 100) {
      this.setData({
        questionCount: this.data.questionCount + 1
      });
    }
  },

  onCountInput(e) {
    let value = parseInt(e.detail.value) || 1;
    value = Math.max(1, Math.min(100, value));
    this.setData({
      questionCount: value
    });
  },

  // 题目类型选择
  onTypeChange(e) {
    this.setData({
      typeIndex: parseInt(e.detail.value)
    });
  },

  // 模式选择
  onModeChange(e) {
    this.setData({
      mode: e.detail.value
    });
  },

  // 开始练习
  onStartPractice() {
    console.log('开始练习，参数:', {
      bankId: this.data.bankId,
      bankName: this.data.bankName,
      questionCount: this.data.questionCount,
      type: this.data.typeOptions[this.data.typeIndex].value,
      mode: this.data.mode
    });
    
    if (!this.data.bankId) {
      wx.showToast({
        title: '题库ID不能为空',
        icon: 'none'
      });
      return;
    }
    
    this.setData({ loading: true });

    wx.cloud.callFunction({
      name: 'generatePaper',
      data: {
        bankId: this.data.bankId,
        questionCount: this.data.questionCount,
        type: this.data.typeOptions[this.data.typeIndex].value,
        mode: this.data.mode
      }
    }).then(res => {
      console.log('generatePaper返回:', res.result);
      if (res.result.code === 200) {
        const paperData = res.result.data;
        const firstQuestion = paperData.questions[0] || null;

        console.log('试卷题目结构:', JSON.stringify(firstQuestion, null, 2));

        this.setData({
          paperId: paperData.paperId,
          questions: paperData.questions,
          currentIndex: 0,
          currentQuestion: firstQuestion,
          answers: {},
          selectedIndex: 0,
          selectedOptions: [],
          currentAnswer: '',
          showAnswer: paperData.mode === 'practice'
        }, () => {
          console.log('setData完成后，当前answers:', JSON.stringify(this.data.answers));
          console.log('题目数据:', this.data.questions);
          console.log('currentQuestion:', this.data.currentQuestion);
          
          // 关键修复：加载第一题
          if (this.data.questions && this.data.questions.length > 0) {
            console.log('开始加载第一题...');
            this.loadQuestion(0);
          }
        });

        // 考试模式启动计时器
        if (paperData.mode === 'exam') {
          this.startTimer();
        }
      } else {
        wx.showToast({
          title: res.result.message || '生成试卷失败',
          icon: 'none'
        });
      }
    }).catch(err => {
      console.error('生成试卷失败：', err);
      wx.showToast({
        title: '生成试卷失败，请重试',
        icon: 'none'
      });
    }).finally(() => {
      this.setData({ loading: false });
    });
  },

  // 启动计时器
  startTimer() {
    let seconds = 0;
    this.data.timerInterval = setInterval(() => {
      seconds++;
      const minutes = Math.floor(seconds / 60);
      const secs = seconds % 60;
      this.setData({
        timer: `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
      });
    }, 1000);
  },

  // 选项点击（单选/多选）
  onOptionTap(e) {
    const dataset = e.currentTarget.dataset;
    const index = dataset.index;
    const value = dataset.value;
    const question = this.data.currentQuestion;

    console.log('===== onOptionTap 开始 =====');
    console.log('点击选项:', index, value, 'type:', question.type);

    if (!question) return;

    const questionId = question.questionId;
    console.log('questionId:', questionId, '保存答案:', index + 1);
    console.log('保存前 answers:', JSON.stringify(this.data.answers));

    // 直接修改 this.data（同步操作）
    // 索引从1开始，避免数字0带来的falsy问题
    if (question.type === 'single') {
      this.data.answers[questionId] = index + 1;
      this.data.selectedIndex = index + 1;
      console.log('直接修改 answers:', JSON.stringify(this.data.answers));

      // 触发 UI 更新，使用回调确保完成
      this.setData({
        answers: this.data.answers,
        selectedIndex: index + 1
      }, () => {
        console.log('UI更新完成，当前 answers:', JSON.stringify(this.data.answers));
        console.log('===== onOptionTap 结束 =====');
      });
    } else if (question.type === 'multiple') {
      const current = this.data.selectedOptions || [];
      let newSelected = [...current];
      const idx = index + 1; // 从1开始

      console.log('多选点击 - current:', current, 'newSelected:', newSelected, 'idx:', idx);

      if (newSelected.includes(idx)) {
        newSelected = newSelected.filter(i => i !== idx);
      } else {
        newSelected.push(idx);
      }

      console.log('多选点击 - 处理后 newSelected:', newSelected);

      // 修复：将数字索引转换为字母答案
      const optionChars = newSelected
        .filter(i => i >= 1 && i <= 4) // 确保索引有效
        .map(i => ['A', 'B', 'C', 'D'][i - 1])
        .join('');
      
      console.log('多选点击 - 转换后 optionChars:', optionChars);
      
      this.data.answers[questionId] = optionChars;
      this.data.selectedOptions = newSelected;

      this.setData({
        answers: this.data.answers,
        selectedOptions: newSelected
      }, () => {
        console.log('多选UI更新完成, answers:', JSON.stringify(this.data.answers));
      });
    }
  },

  // 判断题选择
  onJudgeSelect(e) {
    const { value } = e.currentTarget.dataset;
    const question = this.data.currentQuestion;
    if (!question) return;
    
    const questionId = question.questionId || question._id;
    // 直接保存答案
    this.data.answers[questionId] = value;
    this.setData({
      answers: this.data.answers,
      currentAnswer: value
    }, () => {
      console.log('判断题答案已保存:', questionId, value);
    });
  },

  // 填空题输入（每个空独立）
  onFillInput(e) {
    const question = this.data.currentQuestion;
    if (!question) return;

    const index = parseInt(e.currentTarget.dataset.index);
    const value = e.detail.value;

    // 更新 fillAnswers 数组对应位置
    const fillAnswers = [...this.data.fillAnswers];
    fillAnswers[index] = value;

    // 同步清空该空的正确状态（用户正在修改）
    const fillCorrectArr = [...this.data.fillCorrectArr];
    fillCorrectArr[index] = undefined;

    // 将所有填空答案用 | 连接后保存到 answers
    const questionId = question.questionId || question._id;
    this.data.answers[questionId] = fillAnswers.join('|');

    this.setData({
      fillAnswers: fillAnswers,
      fillCorrectArr: fillCorrectArr,
      answers: this.data.answers
    }, () => {
      console.log('填空题第' + (index + 1) + '空答案已保存:', value, '| 完整答案:', this.data.answers[questionId]);
    });
  },

  // 文本输入（简答题）
  onTextInput(e) {
    const question = this.data.currentQuestion;
    if (!question) return;

    const questionId = question.questionId || question._id;
    const value = e.detail.value;
    // 直接保存答案
    this.data.answers[questionId] = value;
    this.setData({
      answers: this.data.answers,
      currentAnswer: value
    }, () => {
      console.log('文本输入答案已保存:', questionId, value);
    });
  },

  

  // 检查选项是否被选中（索引从1开始）
  // 注意：此函数未被wxml直接使用，UI使用selectedIndex和selectedOptions
  isOptionSelected(index) {
    const question = this.data.currentQuestion;
    if (!question || !question.questionId) return false;
  },

  // 辅助函数：判断多选题选项是否被选中（索引从1开始）
  isMultipleSelected(idx) {
    const selectedOptions = this.data.selectedOptions || [];
    console.log('isMultipleSelected检查:', idx, 'selectedOptions:', selectedOptions, 'includes?', selectedOptions.includes(idx));
    return selectedOptions.includes(idx);
  },

  // 检查选项是否被选中（索引从1开始）- 原函数完整版
  checkIsOptionSelected(index) {
    const question = this.data.currentQuestion;
    if (!question || !question.questionId) return false;

    const answer = this.data.answers[question.questionId];
    if (answer === undefined || answer === null) return false;

    if (question.type === 'single') {
      // 单选：比较数字（答案从1开始）
      return Number(answer) === index + 1;
    } else if (question.type === 'multiple') {
      // 多选：检查是否包含选项字母
      const optionChar = ['A', 'B', 'C', 'D'][index];
      return String(answer).includes(optionChar);
    }
    return false;
  },

  // 上一题
  onPrevious() {
    console.log('===== onPrevious 开始 =====');
    if (this.data.currentIndex > 0) {
      // 确保当前答案已保存
      const question = this.data.currentQuestion;
      if (question && question.questionId) {
        const questionId = question.questionId;
        if (question.type === 'single' && this.data.selectedIndex > 0) {
          this.data.answers[questionId] = this.data.selectedIndex;
        } else if (question.type === 'multiple' && this.data.selectedOptions.length > 0) {
          const optionChars = this.data.selectedOptions.map(i => ['A', 'B', 'C', 'D'][i - 1]).join('');
          this.data.answers[questionId] = optionChars;
        } else if (['judge', 'essay'].includes(question.type) && this.data.currentAnswer) {
          // 判断题、简答题：保存currentAnswer
          this.data.answers[questionId] = this.data.currentAnswer;
        } else if (question.type === 'fill' && this.data.fillAnswers && this.data.fillAnswers.length > 0) {
          // 填空题：保存 fillAnswers 合并后的答案
          this.data.answers[questionId] = this.data.fillAnswers.join('|');
        }
      }
      // 先保存当前题答案，再加载上一题
      this.setData({ answers: this.data.answers }, () => {
        console.log('===== onPrevious 结束 =====');
        this.loadQuestion(this.data.currentIndex - 1);
      });
    }
  },

  // 下一题
  onNext() {
    console.log('===== onNext 开始 =====');
    console.log('currentIndex:', this.data.currentIndex);
    console.log('当前 answers:', JSON.stringify(this.data.answers));

    if (this.data.currentIndex < this.data.questions.length - 1) {
      // 确保当前答案已保存
      const question = this.data.currentQuestion;
      if (question && question.questionId) {
        const questionId = question.questionId;
        console.log('保存当前题:', questionId, 'selectedIndex:', this.data.selectedIndex);
        if (question.type === 'single' && this.data.selectedIndex > 0) {
          this.data.answers[questionId] = this.data.selectedIndex;
        } else if (question.type === 'multiple' && this.data.selectedOptions.length > 0) {
          const optionChars = this.data.selectedOptions.map(i => ['A', 'B', 'C', 'D'][i - 1]).join('');
          this.data.answers[questionId] = optionChars;
        } else if (['judge', 'essay'].includes(question.type) && this.data.currentAnswer) {
          // 判断题、简答题：保存currentAnswer
          this.data.answers[questionId] = this.data.currentAnswer;
        } else if (question.type === 'fill' && this.data.fillAnswers && this.data.fillAnswers.length > 0) {
          // 填空题：保存 fillAnswers 合并后的答案
          this.data.answers[questionId] = this.data.fillAnswers.join('|');
        }
      }
      console.log('保存后 answers:', JSON.stringify(this.data.answers));
      // 先保存当前题答案，再加载下一题
      this.setData({ answers: this.data.answers }, () => {
        console.log('setData完成，准备加载下一题');
        console.log('===== onNext 结束 =====');
        this.loadQuestion(this.data.currentIndex + 1);
      });
    } else {
      // 提交试卷
      this.onSubmit();
    }
  },

  // 保存当前题的答案
  saveCurrentAnswer(callback) {
    const question = this.data.currentQuestion;
    if (!question) {
      callback && callback();
      return;
    }

    const questionId = question.questionId;
    const newAnswers = { ...this.data.answers };

    if (question.type === 'single' && this.data.selectedIndex > 0) {
      newAnswers[questionId] = this.data.selectedIndex;
    } else if (question.type === 'multiple' && this.data.selectedOptions.length > 0) {
      const optionChars = this.data.selectedOptions.map(i => ['A', 'B', 'C', 'D'][i - 1]).join('');
      newAnswers[questionId] = optionChars;
    }

    console.log('保存当前题答案:', questionId, newAnswers[questionId]);

    this.setData({ answers: newAnswers }, () => {
      console.log('答案已保存');
      // 直接传入新的answers到回调
      callback && callback(newAnswers);
    });
  },

  // 加载题目
  loadQuestion(index, callback) {
    const question = this.data.questions[index];
    const questionId = question.questionId;
    // 直接从 this.data.answers 读取，注意不能用 || '' 处理，因为数字0是falsy
    const answer = this.data.answers[questionId];

    // 打印详细的调试信息
    console.log('===== loadQuestion 开始 =====');
    console.log('index:', index);
    console.log('questionId:', questionId);
    console.log('this.data.answers:', JSON.stringify(this.data.answers));
    console.log('读取到的答案:', answer);
    console.log('题目类型:', question.type);
    console.log('题目本身answer属性:', question.answer);
    console.log('this.data.answers[questionId]:', this.data.answers[questionId]);
    console.log('questionId in this.data.answers:', questionId in this.data.answers);

    // 根据答案恢复选中状态（答案从1开始）
    let selectedIndex = 0;
    let selectedOptions = [];

    console.log('answer来源分析:', {
      answer: answer,
      fromAnswers: answer === this.data.answers[questionId],
      fromQuestionAnswer: answer === question.answer,
      answersHasKey: questionId in this.data.answers,
      isPracticeMode: this.data.showAnswer
    });

    // 关键修复：只有当答案确实来自用户选择（存储在answers中）时才应用
    // 在练习模式下，question.answer是正确答案，不应该显示为用户选择
    const isUserAnswer = questionId in this.data.answers;
    
    // 简化逻辑：如果answer存在且来自用户选择，则应用
    if (isUserAnswer && answer !== undefined && answer !== null && answer !== '') {
      if (question.type === 'single') {
        selectedIndex = Number(answer);
      } else if (question.type === 'multiple') {
        // 将字母转换为索引（答案从1开始，所以需要+1）
        const chars = answer.toString().split('');
        selectedOptions = chars.map(c => ['A', 'B', 'C', 'D'].indexOf(c) + 1);
      }
    } else {
      console.log('答案不是用户选择或为空，清空选择状态');
      selectedIndex = 0;
      selectedOptions = [];
    }

    console.log('加载题目:', index, '答案:', answer, '选中索引:', selectedIndex, '多选:', selectedOptions);
    console.log('question.answer (正确答案):', question.answer);
    console.log('this.data.answers:', JSON.stringify(this.data.answers));
    console.log('questionId:', questionId);
    console.log('答案来自用户选择?', questionId in this.data.answers);
    console.log('===== loadQuestion 结束 =====');

    // 确保 answer 不为 undefined，如果是 undefined 则设为空字符串
    const displayAnswer = (answer === undefined || answer === null) ? '' : String(answer);

    this.setData({
      currentIndex: index,
      currentQuestion: question,
      currentAnswer: displayAnswer,
      selectedIndex: selectedIndex,
      selectedOptions: selectedOptions,
      showAnswer: this.data.mode === 'practice'
    }, () => {
      // 填空题：初始化 fillAnswers 和 fillCorrectArr
      if (question.type === 'fill') {
        const savedAnswer = this.data.answers[questionId];
        if (savedAnswer) {
          this.setData({
            fillAnswers: savedAnswer.split('|'),
            fillCorrectArr: []
          });
        } else {
          this.setData({
            fillAnswers: [],
            fillCorrectArr: []
          });
        }
      }
      // setData 完成后执行回调
      console.log('题目加载完成');
      callback && callback();
    });
  },

  // 提交试卷
  onSubmit() {
    // 等待 setData 完成后检查
    this.setData({}, () => {
      const answers = this.data.answers;
      // 修复：不能用 !answers[q.questionId]，因为数字0是falsy值
      const unansweredCount = this.data.questions.filter(q => 
        answers[q.questionId] === undefined || answers[q.questionId] === null
      ).length;

      if (unansweredCount > 0) {
        wx.showModal({
          title: '提示',
          content: `还有${unansweredCount}道题未作答，确定要提交吗？`,
          success: (res) => {
            if (res.confirm) {
              this.doSubmit(answers);
            }
          }
        });
      } else {
        wx.showModal({
          title: '确认提交',
          content: '确定要提交试卷吗？',
          success: (res) => {
            if (res.confirm) {
              this.doSubmit(answers);
            }
          }
        });
      }
    });
  },

  // 执行提交
  doSubmit(answers) {
    console.log('========== doSubmit 开始 ==========');
    console.log('1. 接收的answers:', JSON.stringify(answers));
    console.log('2. 当前data.answers:', JSON.stringify(this.data.answers));
    console.log('3. paperId:', this.data.paperId);
    console.log('4. mode:', this.data.mode);
    console.log('5. questions数量:', this.data.questions ? this.data.questions.length : 0);

    wx.showLoading({ title: '提交中...' });

    // 使用传入的answers或this.data.answers
    let finalAnswers = answers || this.data.answers;
    console.log('6. 原始finalAnswers:', JSON.stringify(finalAnswers));

    // 转换答案：将数字答案（1-4）转换为字母（A-D），以匹配后端正确答案格式
    finalAnswers = { ...finalAnswers };
    let convertedCount = 0;
    for (const questionId in finalAnswers) {
      const ans = finalAnswers[questionId];
      // 如果是数字（单选），从1开始转换为字母（1->A, 2->B, 3->C, 4->D）
      if (typeof ans === 'number' && ans > 0 && ans <= 4) {
        finalAnswers[questionId] = String.fromCharCode(64 + ans); // 65='A', 66='B', ...
        convertedCount++;
        console.log(`7. 转换答案: ${questionId} 从 ${ans} 转为 ${finalAnswers[questionId]}`);
      }
      // 多选题答案已经是字母字符串，无需转换
    }
    console.log('8. 共转换了', convertedCount, '个答案');
    console.log('9. 最终提交的答案:', JSON.stringify(finalAnswers));

    // 计算答题时长
    const duration = this.data.mode === 'exam' ? this.parseTimer(this.data.timer) : 0;
    console.log('10. 答题时长:', duration);

    console.log('11. 开始调用submitAnswers云函数...');
    wx.cloud.callFunction({
      name: 'submitAnswers',
      data: {
        paperId: this.data.paperId,
        answers: finalAnswers,
        duration: duration
      }
    }).then(res => {
      console.log('12. submitAnswers返回:', JSON.stringify(res));
      wx.hideLoading();

      if (res.result.code === 200) {
        // 清除计时器
        if (this.data.timerInterval) {
          clearInterval(this.data.timerInterval);
        }

        // 跳转到结果页
        wx.redirectTo({
          url: `/pages/result/result?paperId=${this.data.paperId}`
        });
      } else {
        wx.showToast({
          title: res.result.message || '提交失败',
          icon: 'none'
        });
      }
    }).catch(err => {
      wx.hideLoading();
      console.error('提交失败：', err);
      wx.showToast({
        title: '提交失败，请重试',
        icon: 'none'
      });
    });
  },

  // 解析计时器字符串为秒数
  parseTimer(timerStr) {
    const [minutes, seconds] = timerStr.split(':').map(Number);
    return minutes * 60 + seconds;
  },

  // 显示答题卡
  onShowSheet() {
    wx.showModal({
      title: '答题卡',
      content: this.generateSheetContent(),
      showCancel: false
    });
  },

  // 生成答题卡内容
  generateSheetContent() {
    return this.data.questions.map((q, index) => {
      // 修复：不能用 !!answers[q.questionId]，因为数字0是falsy值
      const isAnswered = this.data.answers[q.questionId] !== undefined && this.data.answers[q.questionId] !== null;
      return `${index + 1}. ${isAnswered ? '✓' : '○'}`;
    }).join('\n');
  },

  // 获取题目类型名称
  getTypeName(type) {
    const typeMap = {
      'single': '单选题',
      'multiple': '多选题',
      'fill': '填空题',
      'judge': '判断题',
      'essay': '简答题'
    };
    return typeMap[type] || '未知';
  },

  // 获取难度名称
  getDifficultyName(difficulty) {
    const difficultyMap = {
      'easy': '简单',
      'medium': '中等',
      'hard': '困难'
    };
    return difficultyMap[difficulty] || '未知';
  }
});
