/**
 * 功能描述：导出统计数据为Excel
 * 仅限管理员使用
 */

const cloud = require('wx-server-sdk');
const xlsx = require('xlsx');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { startDate, endDate, userId } = event;

  console.log('========== exportStatistics 云函数开始 ==========');
  console.log('1. OPENID:', wxContext.OPENID);
  console.log('2. 开始日期:', startDate);
  console.log('3. 结束日期:', endDate);
  console.log('4. 用户ID:', userId);

  try {
    // 验证管理员权限
    console.log('5. 开始验证管理员权限...');
    const adminResult = await db.collection('users')
      .where({
        openid: wxContext.OPENID,
        role: 'admin'
      })
      .get();

    console.log('6. 管理员查询结果:', JSON.stringify(adminResult));

    if (adminResult.data.length === 0) {
      console.log('7. 权限验证失败：非管理员用户');
      return {
        code: 403,
        message: '无权限操作，需要管理员权限'
      };
    }

    console.log('8. 权限验证通过');

    // 构建查询条件
    const where = {};
    
    if (startDate) {
      where.date = db.command.gte(new Date(startDate));
    }
    
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      where.date = where.date 
        ? db.command.and(db.command.gte(new Date(startDate)), db.command.lte(end))
        : db.command.lte(end);
    }

    if (userId) {
      where.openid = userId;
    }

    console.log('9. 最终查询条件:', JSON.stringify(where));

    // 查询统计数据
    const statResult = await db.collection('statistics')
      .where(where)
      .orderBy('date', 'desc')
      .get();

    console.log('10. 统计记录数:', statResult.data.length);

    // 获取用户信息用于显示用户名
    const userResult = await db.collection('users')
      .field({
        _id: true,
        username: true,
        openid: true
      })
      .get();

    const userMap = {};
    userResult.data.forEach(user => {
      userMap[user.openid] = user.username;
    });

    // 构建Excel数据
    const excelData = [
      ['用户名', '日期', '练习次数', '总题数', '正确题数', '总分', '正确率(%)', '平均分']
    ];

    statResult.data.forEach(stat => {
      const username = userMap[stat.openid] || stat.openid || '未知';
      const date = stat.date ? new Date(stat.date).toLocaleDateString() : '-';
      const accuracy = stat.totalQuestions > 0
        ? Math.round((stat.correctQuestions / stat.totalQuestions) * 100)
        : 0;
      const avgScore = stat.practiceCount > 0
        ? Math.round(stat.totalScore / stat.practiceCount)
        : 0;

      excelData.push([
        username,
        date,
        stat.practiceCount || 0,
        stat.totalQuestions || 0,
        stat.correctQuestions || 0,
        stat.totalScore || 0,
        accuracy,
        avgScore
      ]);
    });

    // 如果有数据，添加汇总行
    if (statResult.data.length > 0) {
      const totalQuestions = statResult.data.reduce((sum, item) => sum + (item.totalQuestions || 0), 0);
      const totalCorrect = statResult.data.reduce((sum, item) => sum + (item.correctQuestions || 0), 0);
      const totalScore = statResult.data.reduce((sum, item) => sum + (item.totalScore || 0), 0);
      const totalPractice = statResult.data.reduce((sum, item) => sum + (item.practiceCount || 0), 0);
      const overallAccuracy = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;
      const overallAvgScore = totalPractice > 0 ? Math.round(totalScore / totalPractice) : 0;

      excelData.push([]);
      excelData.push([
        '汇总',
        '-',
        totalPractice,
        totalQuestions,
        totalCorrect,
        totalScore,
        overallAccuracy,
        overallAvgScore
      ]);
    }

    // 创建工作簿
    const workbook = xlsx.utils.book_new();
    const worksheet = xlsx.utils.aoa_to_sheet(excelData);

    // 设置列宽
    worksheet['!cols'] = [
      { wch: 15 },  // 用户名
      { wch: 12 },  // 日期
      { wch: 10 },  // 练习次数
      { wch: 10 },  // 总题数
      { wch: 10 },  // 正确题数
      { wch: 10 },  // 总分
      { wch: 12 },  // 正确率
      { wch: 10 }   // 平均分
    ];

    xlsx.utils.book_append_sheet(workbook, worksheet, '统计数据');

    // 转换为Buffer
    const buffer = xlsx.write(workbook, {
      type: 'buffer',
      bookType: 'xlsx'
    });

    // 上传到云存储
    const fileName = `statistics_export_${Date.now()}.xlsx`;
    const cloudPath = `exports/${fileName}`;

    console.log('11. 上传文件到云存储:', cloudPath);
    
    const uploadResult = await cloud.uploadFile({
      cloudPath: cloudPath,
      fileContent: buffer
    });

    console.log('12. 上传结果:', JSON.stringify(uploadResult));

    console.log('========== exportStatistics 云函数结束 ==========');

    return {
      code: 200,
      message: '导出成功',
      data: {
        fileID: uploadResult.fileID,
        fileName: fileName
      }
    };

  } catch (err) {
    console.error('========== exportStatistics 云函数错误 ==========');
    console.error('错误信息:', err.message);
    console.error('错误堆栈:', err.stack);

    return {
      code: 500,
      message: '导出失败，服务器错误',
      error: err.message
    };
  }
};
