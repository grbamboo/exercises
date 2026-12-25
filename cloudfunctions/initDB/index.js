/**
 * 功能描述：初始化数据库和管理员账号
 * 调用方式：wx.cloud.callFunction({ name: 'initDB', data: {} })
 * 上传步骤：
 *   1. 在微信开发者工具中，右键点击cloudfunctions文件夹，选择"新建Node.js云函数"，命名为initDB
 *   2. 将本代码复制到index.js中
 *   3. 右键initDB文件夹，选择"上传并部署：云端安装依赖"
 * 编程语言：JavaScript (Node.js)
 * 数据库：微信云开发数据库
 * 注意事项：此函数用于系统初始化，创建必要的数据库集合和管理员账号
 */

const cloud = require('wx-server-sdk');
const bcrypt = require('bcryptjs');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

exports.main = async (event, context) => {
  const results = {
    collections: [],
    admin: null,
    errors: []
  };

  try {
    // ==================== 1. 创建数据库集合 ====================

    const collections = ['users', 'question_banks', 'questions', 'answer_records', 'statistics', 'papers'];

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
        // 密码：123456 (bcrypt加密)
        const hashedPassword = await bcrypt.hash('123456', 10);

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
          password: '123456',
          note: '请尽快修改默认密码'
        };
      }
    } catch (err) {
      results.errors.push({
        type: 'admin',
        error: err.message
      });
    }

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
