/**
 * 功能描述：删除题库及其所有题目
 * 调用方式：wx.cloud.callFunction({ name: 'deleteQuestionBank', data: { bankId } })
 * 上传步骤：
 *   1. 在微信开发者工具中，右键点击cloudfunctions文件夹，选择"新建Node.js云函数"，命名为deleteQuestionBank
 *   2. 将本代码复制到index.js中
 *   3. 右键deleteQuestionBank文件夹，选择"上传并部署：云端安装依赖"
 * 编程语言：JavaScript (Node.js)
 * 数据库：微信云开发数据库（集合名：questions, question_banks）
 * 注意事项：此操作会删除题库下的所有题目，请谨慎使用；建议在前端添加确认提示
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const { bankId } = event;

  try {
    // 参数校验
    if (!bankId) {
      return {
        code: 400,
        message: '题库ID不能为空'
      };
    }

    // 检查题库是否存在
    const bankResult = await db.collection('question_banks')
      .doc(bankId)
      .get();

    if (!bankResult.data) {
      return {
        code: 404,
        message: '题库不存在'
      };
    }

    // 删除题库下的所有题目
    const questionsResult = await db.collection('questions')
      .where({ bankId: bankId })
      .get();

    const deletePromises = questionsResult.data.map(q =>
      db.collection('questions').doc(q._id).remove()
    );

    await Promise.all(deletePromises);

    // 删除题库
    await db.collection('question_banks')
      .doc(bankId)
      .remove();

    return {
      code: 200,
      message: `成功删除题库及${questionsResult.data.length}道题目`,
      data: {
        bankId: bankId,
        deletedQuestions: questionsResult.data.length
      }
    };

  } catch (err) {
    console.error('删除题库失败：', err);
    return {
      code: 500,
      message: '删除题库失败，服务器错误',
      error: err.message
    };
  }
};
