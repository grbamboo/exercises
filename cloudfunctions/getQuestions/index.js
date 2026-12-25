/**
 * 功能描述：获取题库列表或题目详情
 * 调用方式：wx.cloud.callFunction({ name: 'getQuestions', data: { bankId, type, difficulty, limit, offset } })
 * 上传步骤：
 *   1. 在微信开发者工具中，右键点击cloudfunctions文件夹，选择"新建Node.js云函数"，命名为getQuestions
 *   2. 将本代码复制到index.js中
 *   3. 右键getQuestions文件夹，选择"上传并部署：云端安装依赖"
 * 编程语言：JavaScript (Node.js)
 * 数据库：微信云开发数据库（集合名：questions, question_banks）
 * 注意事项：支持按题库ID、类型、难度筛选；支持分页查询
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const { bankId, type, difficulty, limit = 20, offset = 0, action = 'questions' } = event;

  try {
    // 获取题库列表
    if (action === 'banks') {
      const result = await db.collection('question_banks')
        .orderBy('createTime', 'desc')
        .get();

      return {
        code: 200,
        message: '获取成功',
        data: result.data
      };
    }

    // 获取题库详情
    if (action === 'bankDetail' && bankId) {
      const result = await db.collection('question_banks')
        .doc(bankId)
        .get();

      return {
        code: 200,
        message: '获取成功',
        data: result.data
      };
    }

    // 构建查询条件
    const where = {};

    if (bankId) {
      where.bankId = bankId;
    }

    if (type) {
      where.type = type;
    }

    if (difficulty) {
      where.difficulty = difficulty;
    }

    // 获取题目列表
    const result = await db.collection('questions')
      .where(where)
      .skip(offset)
      .limit(limit)
      .orderBy('createTime', 'desc')
      .get();

    // 获取总数
    const countResult = await db.collection('questions')
      .where(where)
      .count();

    return {
      code: 200,
      message: '获取成功',
      data: {
        list: result.data,
        total: countResult.total,
        limit: limit,
        offset: offset
      }
    };

  } catch (err) {
    console.error('获取题目失败：', err);
    return {
      code: 500,
      message: '获取题目失败，服务器错误',
      error: err.message
    };
  }
};
