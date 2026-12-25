/**
 * 功能描述：获取指定用户的练习和考试记录
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { openid } = event;

  console.log('========== getUserRecords 云函数开始 ==========');
  console.log('1. 接收参数:', JSON.stringify({ openid }));
  console.log('2. OPENID:', wxContext.OPENID);

  try {
    // 参数校验
    if (!openid) {
      console.log('3. 参数校验失败：openid为空');
      return {
        code: 400,
        message: '用户ID不能为空'
      };
    }

    // 验证管理员权限
    console.log('4. 开始验证管理员权限...');
    const adminResult = await db.collection('users')
      .where({
        openid: wxContext.OPENID,
        role: 'admin'
      })
      .get();

    console.log('5. 管理员查询结果:', JSON.stringify(adminResult));
    const isAdmin = adminResult.data.length > 0;
    console.log('6. isAdmin:', isAdmin);

    // 非管理员只能查看自己的数据
    if (!isAdmin && openid !== wxContext.OPENID) {
      console.log('7. 非管理员且查询非本人数据，返回403');
      return {
        code: 403,
        message: '无权限查看其他用户的数据'
      };
    }

    // 获取用户的练习记录
    console.log('8. 查询练习记录...');
    const practiceResult = await db.collection('papers')
      .where({
        openid: openid,
        mode: 'practice'
      })
      .field({
        _id: true,
        bankId: true,
        bankName: true,
        questionCount: true,
        score: true,
        correctCount: true,
        duration: true,
        submitTime: true,
        mode: true
      })
      .orderBy('submitTime', 'desc')
      .limit(200)
      .get();

    console.log('9. 练习记录数:', practiceResult.data.length);

    // 获取用户的考试记录
    console.log('10. 查询考试记录...');
    const examResult = await db.collection('papers')
      .where({
        openid: openid,
        mode: 'exam'
      })
      .field({
        _id: true,
        bankId: true,
        bankName: true,
        questionCount: true,
        score: true,
        correctCount: true,
        duration: true,
        submitTime: true,
        mode: true
      })
      .orderBy('submitTime', 'desc')
      .limit(200)
      .get();

    console.log('11. 考试记录数:', examResult.data.length);

    // 处理练习记录，添加题库名称
    const processedPracticeList = practiceResult.data.map(item => ({
      ...item,
      totalQuestions: item.questionCount,
      typeLabel: '练习'
    }));

    // 处理考试记录，添加题库名称
    const processedExamList = examResult.data.map(item => ({
      ...item,
      totalQuestions: item.questionCount,
      typeLabel: '考试'
    }));

    console.log('12. 处理的练习记录:', JSON.stringify(processedPracticeList.slice(0, 2)));
    console.log('13. 处理的考试记录:', JSON.stringify(processedExamList.slice(0, 2)));

    console.log('========== getUserRecords 云函数结束 ==========');

    // 如果没有任何记录
    if (processedPracticeList.length === 0 && processedExamList.length === 0) {
      return {
        code: 404,
        message: '暂无记录',
        practiceList: [],
        examList: []
      };
    }

    return {
      code: 200,
      message: '获取成功',
      practiceList: processedPracticeList,
      examList: processedExamList
    };

  } catch (err) {
    console.error('========== getUserRecords 云函数错误 ==========');
    console.error('错误信息:', err.message);
    console.error('错误堆栈:', err.stack);
    console.error('===============================================');
    
    return {
      code: 500,
      message: '获取用户记录失败，服务器错误',
      error: err.message
    };
  }
};
