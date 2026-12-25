/**
 * 功能描述：提交答案并自动评分
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { paperId, answers = {}, duration = 0 } = event;

  console.log('========== submitAnswers 云函数开始 ==========');
  console.log('1. 接收参数:', JSON.stringify({ paperId, answers, duration }));
  console.log('2. OPENID:', wxContext.OPENID);

  try {
    // 参数校验
    if (!paperId) {
      console.log('3. 参数校验失败：paperId为空');
      return {
        code: 400,
        message: '试卷ID不能为空'
      };
    }

    // 获取试卷信息
    console.log('4. 开始获取试卷信息, paperId:', paperId);
    const paperResult = await db.collection('papers')
      .doc(paperId)
      .get();

    console.log('5. 试卷查询结果:', JSON.stringify(paperResult));

    if (!paperResult.data) {
      console.log('6. 试卷不存在');
      return {
        code: 404,
        message: '试卷不存在'
      };
    }

    const paper = paperResult.data;
    console.log('7. 试卷信息:', JSON.stringify(paper));

    // 获取题目详细信息（包含答案）
    const questionIds = paper.questions.map(q => q.questionId);
    console.log('8. 题目ID列表:', JSON.stringify(questionIds));
    
    const questionsResult = await db.collection('questions')
      .where({
        _id: _.in(questionIds)
      })
      .get();

    console.log('9. 题目查询结果数量:', questionsResult.data.length);

    const questionsMap = {};
    questionsResult.data.forEach(q => {
      questionsMap[q._id] = q;
    });

    let correctCount = 0;
    let totalScore = 0;
    let maxScore = paper.questions.length * 100;

    const answerDetails = [];

    // 评分逻辑
    console.log('10. 开始评分...');
    paper.questions.forEach((q, index) => {
      const question = questionsMap[q.questionId];
      const userAnswer = answers[q.questionId];
      const correctAnswer = question.answer;

      console.log(`11. 第${index + 1}题: userAnswer=${userAnswer}, correctAnswer=${correctAnswer}`);

      let isCorrect = false;
      let score = 0;
      let fillCorrectArr = undefined;

      if (!userAnswer) {
        score = 0;
      } else if (q.type === 'single' || q.type === 'judge') {
        isCorrect = userAnswer === correctAnswer;
        score = isCorrect ? 100 : 0;
      } else if (q.type === 'multiple') {
        const userAnswers = userAnswer.split('').sort().join('');
        const correctAnswers = correctAnswer.split('').sort().join('');
        isCorrect = userAnswers === correctAnswers;
        score = isCorrect ? 100 : 0;
      } else if (q.type === 'fill') {
        // 填空题：按 | 分隔逐空评分
        const correctBlanks = (correctAnswer || '').split('|').map(b => b.trim());
        const userBlanks = (userAnswer || '').split('|').map(b => b.trim());
        const blankCount = correctBlanks.length;

        // 记录每空的正确状态
        const fillCorrectArr = correctBlanks.map((correctBlank, i) => {
          const userBlank = userBlanks[i] || '';
          const keywords = correctBlank.split(',').map(k => k.trim().toLowerCase());
          const userLower = userBlank.toLowerCase();
          return keywords.some(keyword => userLower.includes(keyword));
        });

        // 全部正确才算对
        isCorrect = fillCorrectArr.every(v => v === true);
        // 每空 100 / blankCount 分
        const perBlankScore = 100 / blankCount;
        score = fillCorrectArr.filter(v => v === true).length * perBlankScore;
      } else if (q.type === 'essay') {
        // 简答题：按关键词覆盖率评分
        // 分词改用英文大括号 {} 包裹关键词，匹配时去除所有标点符号
        const stripPunct = (str) => (str || '').replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, '').toLowerCase();
        const normUser = stripPunct(userAnswer);

        if (!normUser) {
          score = 0;
          isCorrect = false;
        } else {
          // 从标准答案中提取所有 {...} 之间的内容作为关键词
          const keywordMatches = (correctAnswer || '').match(/\{([^}]+)\}/g);
          if (!keywordMatches || keywordMatches.length === 0) {
            // 兼容旧格式：如果没有大括号，回退到逗号分隔
            const rawCorrect = (correctAnswer || '').replace(/[，,]/g, ' ');
            const keywords = rawCorrect.split(/\s+/).filter(k => k.trim().length > 0)
              .map(k => stripPunct(k));
            if (keywords.length === 0) {
              score = 0;
              isCorrect = false;
            } else {
              const matched = keywords.filter(kw => normUser.includes(kw)).length;
              const coverage = matched / keywords.length;
              isCorrect = coverage >= 0.6;
              score = Math.round(coverage * 100);
            }
          } else {
            // 新格式：提取 {...} 中的关键词（去重）
            const keywords = [...new Set(keywordMatches.map(m => stripPunct(m.replace(/^\{|\}$/g, ''))))];
            const matched = keywords.filter(kw => kw.length > 0 && normUser.includes(kw)).length;
            const coverage = matched / keywords.length;
            isCorrect = coverage >= 0.6;
            score = Math.round(coverage * 100);
          }
        }
      }

      if (isCorrect) {
        correctCount++;
      }

      totalScore += score;

      answerDetails.push({
        questionId: q.questionId,
        question: q.question,
        type: q.type,
        userAnswer: userAnswer || '未作答',
        correctAnswer: correctAnswer,
        isCorrect: isCorrect,
        score: score,
        explanation: q.explanation,
        fillCorrectArr: q.type === 'fill' ? fillCorrectArr : undefined
      });
    });

    console.log('12. 评分完成: correctCount=', correctCount, ', totalScore=', totalScore);

    // 计算最终得分（百分比）
    const finalScore = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;
    console.log('13. 最终得分:', finalScore);

    // 更新试卷状态
    console.log('14. 开始更新试卷状态...');
    await db.collection('papers')
      .doc(paperId)
      .update({
        data: {
          status: 'completed',
          answers: answers,
          answerDetails: answerDetails,
          score: finalScore,
          correctCount: correctCount,
          duration: duration,
          submitTime: new Date()
        }
      });
    console.log('15. 试卷状态更新完成');

    // 批量插入答题记录
    const batchTime = new Date();
    const today = new Date(batchTime.getFullYear(), batchTime.getMonth(), batchTime.getDate());
    console.log('16. 开始插入答题记录..., today=', today.toISOString());

    for (const detail of answerDetails) {
      const questionScore = detail.score / 100;

      await db.collection('answer_records').add({
        data: {
          openid: wxContext.OPENID,
          paperId: paperId,
          questionId: detail.questionId,
          userAnswer: detail.userAnswer,
          correctAnswer: detail.correctAnswer,
          isCorrect: detail.isCorrect,
          score: questionScore,
          createTime: batchTime
        }
      });
    }
    console.log('17. 答题记录插入完成');

    // 更新每日统计
    console.log('18. 开始更新每日统计...');
    const statResult = await db.collection('statistics')
      .where({
        openid: wxContext.OPENID,
        date: today
      })
      .get();

    console.log('19. 统计查询结果:', JSON.stringify(statResult));

    if (statResult.data.length > 0) {
      console.log('20. 存在当日统计，更新现有统计');
      const stat = statResult.data[0];
      await db.collection('statistics')
        .doc(stat._id)
        .update({
          data: {
            totalQuestions: _.inc(paper.questions.length),
            correctQuestions: _.inc(correctCount),
            totalScore: _.inc(finalScore),
            practiceCount: _.inc(1),
            updateTime: new Date()
          }
        });
      console.log('21. 统计更新完成');
    } else {
      console.log('22. 不存在当日统计，创建新统计');
      await db.collection('statistics').add({
        data: {
          openid: wxContext.OPENID,
          date: today,
          totalQuestions: paper.questions.length,
          correctQuestions: correctCount,
          totalScore: finalScore,
          practiceCount: 1,
          createTime: batchTime,
          updateTime: batchTime
        }
      });
      console.log('23. 统计创建完成');
    }

    console.log('========== submitAnswers 云函数结束 ==========');

    return {
      code: 200,
      message: '提交成功',
      data: {
        score: finalScore,
        correctCount: correctCount,
        totalQuestions: paper.questions.length,
        accuracy: Math.round((correctCount / paper.questions.length) * 100),
        duration: duration,
        answerDetails: answerDetails
      }
    };

  } catch (err) {
    console.error('========== submitAnswers 云函数错误 ==========');
    console.error('错误信息:', err.message);
    console.error('错误堆栈:', err.stack);
    console.error('==============================================');
    
    return {
      code: 500,
      message: '提交答案失败，服务器错误',
      error: err.message
    };
  }
};
