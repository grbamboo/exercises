/**
 * 功能描述：初始化数据库 - 创建审核所需的集合和字段
 * 调用方式：wx.cloud.callFunction({ name: 'initReviewDB', data: {} })
 * 
 * 执行后会自动：
 * 1. 创建 registrationApplications 集合（如果不存在）
 * 2. 在 users 集合中添加 status 字段（默认值：approved）
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

exports.main = async (event, context) => {
  try {
    const results = {
      collectionCreated: false,
      usersUpdated: 0,
      errors: []
    };

    // 1. 检查 registrationApplications 集合是否存在，如果不存在则创建
    try {
      await db.collection('registrationApplications').count();
      results.collectionCreated = true;
      results.message = 'registrationApplications 集合已存在';
    } catch (e) {
      // 集合不存在，尝试创建
      try {
        await db.createCollection('registrationApplications');
        results.collectionCreated = true;
        
        // 创建索引
        await db.collection('registrationApplications').addIndex({
          index: {
            fields: [{ fieldName: 'status', order: 'asc' }]
          }
        });
        await db.collection('registrationApplications').addIndex({
          index: {
            fields: [{ fieldName: 'openid', order: 'asc' }]
          }
        });
        await db.collection('registrationApplications').addIndex({
          index: {
            fields: [{ fieldName: 'username', order: 'asc' }]
          }
        });
        
        results.message = 'registrationApplications 集合创建成功，已添加索引';
      } catch (createErr) {
        results.errors.push(`创建集合失败: ${createErr.message}`);
      }
    }

    // 2. 为 users 集合中没有 status 字段的用户添加默认值
    try {
      // 查询所有用户
      const usersResult = await db.collection('users').get();
      const users = usersResult.data;
      
      let updatedCount = 0;
      
      for (const user of users) {
        // 如果用户没有 status 字段，或者 status 为 undefined/null
        if (!user.status) {
          await db.collection('users').doc(user._id).update({
            data: {
              status: 'approved'  // 已有用户默认为已通过审核
            }
          });
          updatedCount++;
        }
      }
      
      results.usersUpdated = updatedCount;
    } catch (updateErr) {
      results.errors.push(`更新用户状态失败: ${updateErr.message}`);
    }

    return {
      code: 200,
      message: '数据库初始化完成',
      data: results
    };

  } catch (err) {
    console.error('初始化数据库失败：', err);
    return {
      code: 500,
      message: '初始化失败',
      error: err.message
    };
  }
};
