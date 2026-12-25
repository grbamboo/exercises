/**
 * 功能描述：获取统计报表数据
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const _ = db.command;
const $ = _.aggregate;

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { type = 'daily', userId, startDate = null, endDate = null, mode = null } = event;
  // 使用 let 声明 userId，允许后续修改
  let effectiveUserId = userId;

  console.log('========== getStatistics 云函数开始 ==========');
  console.log('1. 接收参数:', JSON.stringify({ type, userId, startDate, endDate }));
  console.log('2. OPENID:', wxContext.OPENID);
  console.log('3. 请求类型:', type);

  try {
    // 验证管理员权限 - 详细日志
    console.log('4. 开始验证管理员权限...');
    const adminResult = await db.collection('users')
      .where({
        openid: wxContext.OPENID,
        role: 'admin'
      })
      .get();

    console.log('5. 管理员查询结果:', JSON.stringify(adminResult));
    console.log('6. 查询到的管理员数量:', adminResult.data.length);

    const isAdmin = adminResult.data.length > 0;
    console.log('7. isAdmin:', isAdmin);

    // 非管理员只能查看自己的数据
    if (!isAdmin && !effectiveUserId) {
      console.log('8. 非管理员，使用自己的openid');
      effectiveUserId = wxContext.OPENID;
    }

    // 根据类型返回不同的统计数据
    if (type === 'overview') {
      console.log('9. 请求类型: overview');
      return await getOverviewData(isAdmin, effectiveUserId, startDate, endDate);
    } else if (type === 'daily') {
      console.log('9. 请求类型: daily');
      return await getDailyData(isAdmin, effectiveUserId, startDate, endDate);
    } else if (type === 'userlist') {
      console.log('9. 请求类型: userlist');
      if (!isAdmin) {
        console.log('10. 非管理员请求userlist，返回403');
        return {
          code: 403,
          message: '无权限操作，需要管理员权限'
        };
      }
      return await getUserListData(startDate, endDate);
    } else if (type === 'question') {
      console.log('9. 请求类型: question');
      return await getQuestionStatistics(isAdmin);
    } else if (type === 'history') {
      console.log('9. 请求类型: history');
      return await getHistoryData(isAdmin, effectiveUserId, startDate, endDate, mode);
    } else {
      console.log('10. 不支持的类型:', type);
      return {
        code: 400,
        message: '不支持的统计类型'
      };
    }

  } catch (err) {
    console.error('========== getStatistics 云函数错误 ==========');
    console.error('错误信息:', err.message);
    console.error('错误堆栈:', err.stack);
    console.error('===============================================');
    
    return {
      code: 500,
      message: '获取统计数据失败，服务器错误',
      error: err.message
    };
  }
};

// 获取概览数据（分离练习和考试统计）
async function getOverviewData(isAdmin, userId, startDate, endDate) {
  console.log('========== getOverviewData 开始 ==========');
  const where = isAdmin ? {} : { openid: userId };
  console.log('1. 查询条件:', JSON.stringify(where));

  // 添加时间区间过滤
  if (startDate || endDate) {
    where.submitTime = {};
    if (startDate) {
      const start = new Date(startDate);
      start.setHours(0, 0, 0, 0);
      where.submitTime.$gte = start;
    }
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      where.submitTime.$lte = end;
    }
    console.log('1.1 时间区间过滤:', JSON.stringify(where.submitTime));
  }

  // 获取用户总数（仅管理员）
  let userCount = 0;
  if (isAdmin) {
    console.log('2. 是管理员，获取用户总数');
    const userResult = await db.collection('users').count();
    userCount = userResult.total;
    console.log('3. 用户总数:', userCount);
  }

  // 从 papers 集合分别统计练习和考试
  console.log('4. 从 papers 集合获取数据');
  
  // 获取所有练习记录
  const practicePapersResult = await db.collection('papers')
    .where({ ...where, mode: 'practice' })
    .field({
      questionCount: true,
      correctCount: true,
      score: true
    })
    .get();
  
  // 获取所有考试记录
  const examPapersResult = await db.collection('papers')
    .where({ ...where, mode: 'exam' })
    .field({
      questionCount: true,
      correctCount: true,
      score: true
    })
    .get();

  console.log('5. 练习记录数:', practicePapersResult.data.length);
  console.log('6. 考试记录数:', examPapersResult.data.length);

  // 汇总练习统计
  let practiceTotalQuestions = 0;
  let practiceCorrectQuestions = 0;
  let practiceTotalScore = 0;
  let practiceCount = 0;

  practicePapersResult.data.forEach(paper => {
    practiceTotalQuestions += paper.questionCount || 0;
    practiceCorrectQuestions += paper.correctCount || 0;
    practiceTotalScore += paper.score || 0;
    practiceCount += 1;
  });

  // 汇总考试统计
  let examTotalQuestions = 0;
  let examCorrectQuestions = 0;
  let examTotalScore = 0;
  let examCount = 0;

  examPapersResult.data.forEach(paper => {
    examTotalQuestions += paper.questionCount || 0;
    examCorrectQuestions += paper.correctCount || 0;
    examTotalScore += paper.score || 0;
    examCount += 1;
  });

  // 计算练习统计
  const practiceAccuracy = practiceTotalQuestions > 0 ? Math.round((practiceCorrectQuestions / practiceTotalQuestions) * 100) : 0;
  const practiceAvgScore = practiceCount > 0 ? Math.round(practiceTotalScore / practiceCount) : 0;

  // 计算考试统计
  const examAccuracy = examTotalQuestions > 0 ? Math.round((examCorrectQuestions / examTotalQuestions) * 100) : 0;
  const examAvgScore = examCount > 0 ? Math.round(examTotalScore / examCount) : 0;

  // 合并总数
  const totalQuestions = practiceTotalQuestions + examTotalQuestions;
  const correctQuestions = practiceCorrectQuestions + examCorrectQuestions;
  const totalScore = practiceTotalScore + examTotalScore;
  const totalCount = practiceCount + examCount;

  const accuracy = totalQuestions > 0 ? Math.round((correctQuestions / totalQuestions) * 100) : 0;
  const avgScore = totalCount > 0 ? Math.round(totalScore / totalCount) : 0;

  const result = {
    code: 200,
    message: '获取成功',
    data: {
      userCount: userCount,
      // 总计
      practiceCount: totalCount,
      totalQuestions: totalQuestions,
      correctQuestions: correctQuestions,
      accuracy: accuracy,
      avgScore: avgScore,
      // 分离统计
      practice: {
        count: practiceCount,
        totalQuestions: practiceTotalQuestions,
        correctQuestions: practiceCorrectQuestions,
        totalScore: practiceTotalScore,
        accuracy: practiceAccuracy,
        avgScore: practiceAvgScore
      },
      exam: {
        count: examCount,
        totalQuestions: examTotalQuestions,
        correctQuestions: examCorrectQuestions,
        totalScore: examTotalScore,
        accuracy: examAccuracy,
        avgScore: examAvgScore
      }
    }
  };

  console.log('7. 返回结果:', JSON.stringify(result));
  console.log('========== getOverviewData 结束 ==========');
  
  return result;
}

// 获取每日数据
async function getDailyData(isAdmin, userId, startDate, endDate) {
  console.log('========== getDailyData 开始 ==========');
  const where = isAdmin ? {} : { openid: userId };
  console.log('1. 查询条件:', JSON.stringify(where));

  if (startDate) {
    const start = new Date(startDate);
    start.setHours(0, 0, 0, 0);
    where.date = _.gte(start);
    console.log('2. 起始日期:', startDate);
  }

  if (endDate) {
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    where.date = _.and(where.date || {}, _.lte(end));
    console.log('3. 结束日期:', endDate);
  }

  console.log('4. 最终查询条件:', JSON.stringify(where));

  const result = await db.collection('statistics')
    .where(where)
    .orderBy('date', 'asc')
    .limit(30)
    .get();

  console.log('5. 查询结果数量:', result.data.length);
  console.log('6. 查询结果:', JSON.stringify(result.data));

  console.log('========== getDailyData 结束 ==========');

  return {
    code: 200,
    message: '获取成功',
    data: result.data
  };
}

// 获取用户列表和统计（分别统计练习和考试）
async function getUserListData(startDate, endDate) {
  console.log('========== getUserListData 开始 ==========');
  console.log('时间区间:', startDate, '至', endDate);

  const usersResult = await db.collection('users')
    .field({
      _id: true,
      username: true,
      role: true,
      status: true,
      openid: true,
      applicationId: true,
      usernameSet: true,
      createTime: true,
      lastLoginTime: true
    })
    .orderBy('createTime', 'desc')
    .get();

  console.log('1. 用户总数:', usersResult.data.length);
  console.log('2. 用户列表:', JSON.stringify(usersResult.data));

  // 获取每个用户的统计概览（分别统计练习和考试）
  const usersWithStats = await Promise.all(
    usersResult.data.map(async (user) => {
      console.log('3. 处理用户:', user.username, 'openid:', user.openid);
      
      // 如果用户没有openid，返回空统计数据
      if (!user.openid) {
        console.log('4. 用户没有openid，返回空统计');
        return {
          _id: user._id,
          openid: user.openid,
          username: user.username,
          role: user.role,
          status: user.status,
          applicationId: user.applicationId,
          usernameSet: user.usernameSet,
          createTime: user.createTime,
          lastLoginTime: user.lastLoginTime,
          practiceCount: 0,
          examCount: 0,
          practiceAccuracy: 0,
          examAccuracy: 0,
          totalQuestions: 0,
          correctQuestions: 0,
          accuracy: 0,
          avgScore: 0,
          practice: {
            count: 0,
            totalQuestions: 0,
            correctQuestions: 0,
            accuracy: 0,
            avgScore: 0
          },
          exam: {
            count: 0,
            totalQuestions: 0,
            correctQuestions: 0,
            accuracy: 0,
            avgScore: 0
          }
        };
      }
      
      // 构建时间过滤条件
      const timeFilter = {};
      if (startDate || endDate) {
        timeFilter.submitTime = {};
        if (startDate) {
          const start = new Date(startDate);
          start.setHours(0, 0, 0, 0);
          timeFilter.submitTime.$gte = start;
        }
        if (endDate) {
          const end = new Date(endDate);
          end.setHours(23, 59, 59, 999);
          timeFilter.submitTime.$lte = end;
        }
      }

      // 获取练习记录统计
      const practiceResult = await db.collection('papers')
        .where({
          openid: user.openid,
          mode: 'practice',
          ...timeFilter
        })
        .field({
          questionCount: true,
          correctCount: true,
          score: true
        })
        .get();

      // 获取考试记录统计
      const examResult = await db.collection('papers')
        .where({
          openid: user.openid,
          mode: 'exam',
          ...timeFilter
        })
        .field({
          questionCount: true,
          correctCount: true,
          score: true
        })
        .get();

      console.log('4. 练习记录数:', practiceResult.data.length);
      console.log('5. 考试记录数:', examResult.data.length);

      // 汇总练习统计
      let practiceTotalQuestions = 0;
      let practiceCorrectQuestions = 0;
      let practiceTotalScore = 0;

      practiceResult.data.forEach(paper => {
        practiceTotalQuestions += paper.questionCount || 0;
        practiceCorrectQuestions += paper.correctCount || 0;
        practiceTotalScore += paper.score || 0;
      });

      // 汇总考试统计
      let examTotalQuestions = 0;
      let examCorrectQuestions = 0;
      let examTotalScore = 0;

      examResult.data.forEach(paper => {
        examTotalQuestions += paper.questionCount || 0;
        examCorrectQuestions += paper.correctCount || 0;
        examTotalScore += paper.score || 0;
      });

      // 计算练习统计
      const practiceAccuracy = practiceTotalQuestions > 0
        ? Math.round((practiceCorrectQuestions / practiceTotalQuestions) * 100)
        : 0;
      const practiceAvgScore = practiceResult.data.length > 0
        ? Math.round(practiceTotalScore / practiceResult.data.length)
        : 0;

      // 计算考试统计
      const examAccuracy = examTotalQuestions > 0
        ? Math.round((examCorrectQuestions / examTotalQuestions) * 100)
        : 0;
      const examAvgScore = examResult.data.length > 0
        ? Math.round(examTotalScore / examResult.data.length)
        : 0;

      // 合并总数
      const totalQuestions = practiceTotalQuestions + examTotalQuestions;
      const correctQuestions = practiceCorrectQuestions + examCorrectQuestions;
      const totalScore = practiceTotalScore + examTotalScore;
      const totalCount = practiceResult.data.length + examResult.data.length;

      const accuracy = totalQuestions > 0
        ? Math.round((correctQuestions / totalQuestions) * 100)
        : 0;
      const avgScore = totalCount > 0
        ? Math.round(totalScore / totalCount)
        : 0;

      console.log('6. 用户统计汇总:', {
        practiceCount: practiceResult.data.length,
        examCount: examResult.data.length,
        totalQuestions,
        accuracy,
        avgScore
      });

      return {
        _id: user._id,
        openid: user.openid,
        username: user.username,
        role: user.role,
        status: user.status,
        applicationId: user.applicationId,
        usernameSet: user.usernameSet,
        createTime: user.createTime,
        lastLoginTime: user.lastLoginTime,
        practiceCount: practiceResult.data.length,  // 练习次数
        examCount: examResult.data.length,        // 考试次数
        practiceAccuracy,
        examAccuracy,
        totalQuestions,
        correctQuestions,
        accuracy,
        avgScore,
        practice: {
          count: practiceResult.data.length,
          totalQuestions: practiceTotalQuestions,
          correctQuestions: practiceCorrectQuestions,
          accuracy: practiceAccuracy,
          avgScore: practiceAvgScore
        },
        exam: {
          count: examResult.data.length,
          totalQuestions: examTotalQuestions,
          correctQuestions: examCorrectQuestions,
          accuracy: examAccuracy,
          avgScore: examAvgScore
        }
      };
    })
  );

  console.log('7. 最终结果数量:', usersWithStats.length);
  console.log('8. 返回数据示例:', JSON.stringify(usersWithStats[0]));

  console.log('========== getUserListData 结束 ==========');

  return {
    code: 200,
    message: '获取成功',
    data: usersWithStats
  };
}

// 获取题目统计
async function getQuestionStatistics(isAdmin) {
  console.log('========== getQuestionStatistics 开始 ==========');
  
  if (!isAdmin) {
    console.log('1. 非管理员，返回403');
    return {
      code: 403,
      message: '无权限操作，需要管理员权限'
    };
  }

  // 获取各题库的题目数量
  const banksResult = await db.collection('question_banks')
    .field({
      name: true,
      questionCount: true,
      typeCount: true,
      createTime: true
    })
    .orderBy('createTime', 'desc')
    .get();

  console.log('2. 题库数量:', banksResult.data.length);
  console.log('3. 题库列表:', JSON.stringify(banksResult.data));

  console.log('========== getQuestionStatistics 结束 ==========');

  return {
    code: 200,
    message: '获取成功',
    data: banksResult.data
  };
}

// 获取历史记录（分离练习和考试）
async function getHistoryData(isAdmin, userId, startDate, endDate, mode) {
  console.log('========== getHistoryData 开始 ==========');
  console.log('1. isAdmin:', isAdmin);
  console.log('2. userId:', userId);
  console.log('2.1 时间区间:', startDate, '至', endDate);

  // 根据权限设置查询条件
  const where = isAdmin ? {} : { openid: userId };

  // 添加时间区间过滤
  if (startDate || endDate) {
    where.submitTime = {};
    if (startDate) {
      const start = new Date(startDate);
      start.setHours(0, 0, 0, 0);
      where.submitTime.$gte = start;
    }
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      where.submitTime.$lte = end;
    }
  }

  // 添加模式过滤
  if (mode) {
    where.mode = mode;
  }

  console.log('3. 查询条件:', JSON.stringify(where));

  // 从 papers 集合获取历史记录
  console.log('4. 查询 papers 集合...');
  const papersResult = await db.collection('papers')
    .where(where)
    .orderBy('submitTime', 'desc')
    .limit(100)
    .get();

  console.log('5. papers 记录数:', papersResult.data.length);

  if (papersResult.data.length > 0) {
    // 分离练习和考试记录
    const practiceList = papersResult.data
      .filter(p => p.mode === 'practice')
      .map(item => ({
        ...item,
        typeLabel: '练习'
      }));

    const examList = papersResult.data
      .filter(p => p.mode === 'exam')
      .map(item => ({
        ...item,
        typeLabel: '考试'
      }));

    console.log('6. 练习记录数:', practiceList.length);
    console.log('7. 考试记录数:', examList.length);
    console.log('========== getHistoryData 结束 ==========');
    
    return {
      code: 200,
      message: '获取成功',
      data: papersResult.data,
      practiceList: practiceList,
      examList: examList
    };
  }

  console.log('8. 没有任何历史记录，返回404');
  console.log('========== getHistoryData 结束 ==========');

  return {
    code: 404,
    message: '暂无历史记录',
    data: [],
    practiceList: [],
    examList: []
  };
}
