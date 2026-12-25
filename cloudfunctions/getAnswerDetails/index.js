/**
 * 功能描述：获取答题详情和结果
 * 调用方式：wx.cloud.callFunction({ name: 'getAnswerDetails', data: { paperId } })
 * 上传步骤：
 *   1. 在微信开发者工具中，右键点击cloudfunctions文件夹，选择"新建Node.js云函数"，命名为getAnswerDetails
 *   2. 将本代码复制到index.js中
 *   3. 右键getAnswerDetails文件夹，选择"上传并部署：云端安装依赖"
 * 编程语言：JavaScript (Node.js)
 * 数据库：微信云开发数据库（集合名：papers）
 * 注意事项：用于查看已完成的试卷详情，包括题目、答案、解析和得分
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

exports.main = async (event, context) => {
  const { paperId } = event;

  try {
    // 参数校验
    if (!paperId) {
      return {
        code: 400,
        message: '试卷ID不能为空'
      };
    }

    // 获取试卷信息
    const result = await db.collection('papers')
      .doc(paperId)
      .get();

    if (!result.data) {
      return {
        code: 404,
        message: '试卷不存在'
      };
    }

    const paper = result.data;

    // 如果试卷已完成，确保返回完整答案和解析
    if (paper.status === 'completed' && paper.answerDetails) {
      // 获取题目的完整信息（包含答案和解析）
      const questionIds = paper.questions.map(q => q.questionId);
      const questionsResult = await db.collection('questions')
        .field({
          answer: true,
          explanation: true
        })
        .where({
          _id: db.command.in(questionIds)
        })
        .get();

      const questionsMap = {};
      questionsResult.data.forEach(q => {
        questionsMap[q._id] = q;
      });

      // 更新答题详情
      paper.answerDetails = paper.answerDetails.map(detail => {
        const question = questionsMap[detail.questionId];
        if (question) {
          return {
            ...detail,
            explanation: question.explanation || ''
          };
        }
        return detail;
      });
    }

    return {
      code: 200,
      message: '获取成功',
      data: paper
    };

  } catch (err) {
    console.error('获取答题详情失败：', err);
    return {
      code: 500,
      message: '获取答题详情失败，服务器错误',
      error: err.message
    };
  }
};
