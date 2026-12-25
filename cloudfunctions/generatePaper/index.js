/**
 * 功能描述：随机生成试卷
 * 调用方式：wx.cloud.callFunction({ name: 'generatePaper', data: { bankId, questionCount, type, mode } })
 * 上传步骤：
 *   1. 在微信开发者工具中，右键点击cloudfunctions文件夹，选择"新建Node.js云函数"，命名为generatePaper
 *   2. 将本代码复制到index.js中
 *   3. 右键generatePaper文件夹，选择"上传并部署：云端安装依赖"
 * 编程语言：JavaScript (Node.js)
 * 数据库：微信云开发数据库（集合名：questions）
 * 注意事项：支持练习模式（显示答案）和考试模式（不显示答案）；支持按题目类型筛选
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { bankId, questionCount = 10, type = null, mode = 'practice' } = event;

  try {
    // 参数校验
    if (!bankId) {
      return {
        code: 400,
        message: '题库ID不能为空'
      };
    }

    if (questionCount <= 0 || questionCount > 100) {
      return {
        code: 400,
        message: '题目数量应在1-100之间'
      };
    }

    // 构建查询条件
    const where = { bankId: bankId };

    if (type) {
      where.type = type;
    }

    // 获取题库中的所有题目数量
    const countResult = await db.collection('questions')
      .where(where)
      .count();

    const totalCount = countResult.total;

    if (totalCount === 0) {
      return {
        code: 404,
        message: '题库中没有符合条件的题目'
      };
    }

    // 随机抽取题目的起始位置
    const skipCount = Math.max(0, totalCount - questionCount);
    const randomSkip = Math.floor(Math.random() * (skipCount + 1));
    
    // 获取随机位置的题目（每次多取一些以确保随机性）
    const fetchCount = Math.min(questionCount * 3, totalCount);
    const result = await db.collection('questions')
      .where(where)
      .skip(randomSkip)
      .limit(fetchCount)
      .get();

    const allQuestions = result.data;

    // 再次随机打乱并选取指定数量
    const shuffled = allQuestions.sort(() => 0.5 - Math.random());
    const selectedQuestions = shuffled.slice(0, Math.min(questionCount, allQuestions.length));

    // 创建试卷记录
    const paperData = {
      openid: wxContext.OPENID,
      bankId: bankId,
      bankName: selectedQuestions[0]?.bankName || '未知题库',
      mode: mode, // 'practice' 或 'exam'
      questionCount: selectedQuestions.length,
      questions: selectedQuestions.map(q => {
        // 填空题：从答案中计算空数（以 | 分隔）
        const blankCount = q.type === 'fill' && q.answer
          ? (q.answer.split('|').length)
          : (q.type === 'fill' ? 1 : undefined);
        return {
          questionId: q._id,
          type: q.type,
          question: q.question,
          options: q.options,
          // 在考试模式下不返回答案
          answer: mode === 'practice' ? q.answer : null,
          explanation: mode === 'practice' ? q.explanation : '',
          difficulty: q.difficulty,
          blankCount: blankCount
        };
      }),
      createTime: new Date(),
      status: 'in_progress'
    };

    const paperResult = await db.collection('papers').add({
      data: paperData
    });

    return {
      code: 200,
      message: '试卷生成成功',
      data: {
        paperId: paperResult._id,
        ...paperData
      }
    };

  } catch (err) {
    console.error('生成试卷失败：', err);
    return {
      code: 500,
      message: '生成试卷失败，服务器错误',
      error: err.message
    };
  }
};
