/**
 * 数据库初始化脚本
 * 
 * 使用方法：
 * 1. 在微信开发者工具的云开发控制台中打开"云函数"
 * 2. 创建一个临时云函数，将此代码复制进去
 * 3. 部署并调用该云函数
 * 
 * 此脚本将创建：
 * - 所有必需的数据库集合
 * - 一个默认管理员账号
 * - 数据库安全规则
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

exports.main = async (event, context) => {
  const results = {
    collections: [],
    admin: null,
    securityRules: null,
    errors: []
  };

  try {
    // ==================== 1. 创建数据库集合 ====================

    const collections = ['users', 'question_banks', 'questions', 'answer_records', 'statistics', 'papers', 'invitationCodes'];

    for (const collectionName of collections) {
      try {
        // 尝试插入一条临时数据来创建集合
        await db.collection(collectionName).add({
          data: {
            _temp: true,
            _createTime: new Date()
          }
        });

        // 删除临时数据
        const tempData = await db.collection(collectionName).where({ _temp: true }).get();
        if (tempData.data.length > 0) {
          await db.collection(collectionName).doc(tempData.data[0]._id).remove();
        }

        results.collections.push({
          name: collectionName,
          status: 'created'
        });
      } catch (err) {
        if (err.errCode === -502001) {
          // 集合已存在
          results.collections.push({
            name: collectionName,
            status: 'existed'
          });
        } else {
          results.errors.push({
            type: 'collection',
            name: collectionName,
            error: err.message
          });
        }
      }
    }

    // ==================== 1.5 创建邀请码集合索引 ====================
    try {
      // invitationCodes 集合索引
      await db.collection('invitationCodes').createIndex({
        name: 'idx_code_status',
        fields: [
          { fieldPath: 'code', type: 'single' },
          { fieldPath: 'status', type: 'single' }
        ]
      });
      results.indexes.push({
        collection: 'invitationCodes',
        name: 'idx_code_status',
        status: 'created'
      });
    } catch (e) {
      // 索引可能已存在
    }

    try {
      await db.collection('invitationCodes').createIndex({
        name: 'idx_createdBy',
        fields: [{ fieldPath: 'createdByOpenid', type: 'single' }]
      });
      results.indexes.push({
        collection: 'invitationCodes',
        name: 'idx_createdBy',
        status: 'created'
      });
    } catch (e) {
      // 索引可能已存在
        if (err.errCode === -502001) {
          // 集合已存在
          results.collections.push({
            name: collectionName,
            status: 'existed'
          });
        } else {
          results.errors.push({
            type: 'collection',
            name: collectionName,
            error: err.message
          });
        }
      }
    }

    // ==================== 2. 创建默认管理员账号 ====================

    try {
      // 检查是否已存在admin用户
      const adminCheck = await db.collection('users')
        .where({ username: 'admin' })
        .get();

      if (adminCheck.data.length > 0) {
        results.admin = {
          status: 'existed',
          username: 'admin'
        };
      } else {
        // 创建默认管理员账号
        // 密码：admin123 (bcrypt加密)
        const bcrypt = require('bcryptjs');
        const hashedPassword = await bcrypt.hash('admin123', 10);

        await db.collection('users').add({
          data: {
            username: 'admin',
            password: hashedPassword,
            role: 'admin',
            openid: null,
            createTime: new Date(),
            updateTime: new Date(),
            lastLoginTime: null
          }
        });

        results.admin = {
          status: 'created',
          username: 'admin',
          password: 'admin123',
          note: '请尽快修改默认密码'
        };
      }
    } catch (err) {
      results.errors.push({
        type: 'admin',
        error: err.message
      });
    }

    // ==================== 3. 创建数据库索引建议 ====================

    results.indexes = [
      {
        collection: 'users',
        index: 'username',
        note: '用户名索引，用于登录查询'
      },
      {
        collection: 'users',
        index: 'openid',
        note: 'OpenID索引，用于微信登录查询'
      },
      {
        collection: 'questions',
        index: 'bankId',
        note: '题库ID索引，用于查询题库下的题目'
      },
      {
        collection: 'questions',
        index: 'bankId_type',
        note: '复合索引，用于按题库和类型查询'
      },
      {
        collection: 'papers',
        index: 'openid_status',
        note: '复合索引，用于查询用户的试卷记录'
      },
      {
        collection: 'statistics',
        index: 'openid_date',
        note: '复合索引，用于查询用户的每日统计'
      }
    ];

    // ==================== 4. 安全规则建议 ====================

    results.securityRules = {
      users: {
        read: 'auth != null && role == "admin" || openid == auth.openid',
        write: 'auth != null && role == "admin"'
      },
      question_banks: {
        read: 'auth != null',
        write: 'auth != null && role == "admin"'
      },
      questions: {
        read: 'auth != null',
        write: 'auth != null && role == "admin"'
      },
      answer_records: {
        read: 'auth != null && role == "admin" || openid == auth.openid',
        write: 'auth != null && role == "admin" || openid == auth.openid'
      },
      statistics: {
        read: 'auth != null && role == "admin" || openid == auth.openid',
        write: 'auth != null && role == "admin" || openid == auth.openid'
      },
      papers: {
        read: 'auth != null && role == "admin" || openid == auth.openid',
        write: 'auth != null && role == "admin" || openid == auth.openid'
      }
    };

    return {
      code: 200,
      message: '数据库初始化完成',
      data: results
    };

  } catch (err) {
    console.error('数据库初始化失败：', err);
    return {
      code: 500,
      message: '数据库初始化失败',
      error: err.message
    };
  }
};
