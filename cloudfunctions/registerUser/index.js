/**
 * 功能描述：用户注册申请（人工审核制）
 * 调用方式：wx.cloud.callFunction({ name: 'registerUser', data: { username, password, role, nickname, avatarUrl, formId } })
 * 注意：此函数现在会提交注册申请，需要管理员审核后才能登录
 */

const cloud = require('wx-server-sdk');
const bcrypt = require('bcryptjs');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { username, password, role = 'user', openid, nickname, avatarUrl, formId } = event;

  try {
    // 如果没有传入openid，使用云函数获取的openid
    const userOpenid = openid || wxContext.OPENID;

    // 参数校验
    if (!username || !password) {
      return {
        code: 400,
        message: '用户名和密码不能为空'
      };
    }

    // 检查用户名长度
    if (username.length < 3 || username.length > 20) {
      return {
        code: 400,
        message: '用户名长度应为3-20个字符'
      };
    }

    // 检查密码长度
    if (password.length < 6) {
      return {
        code: 400,
        message: '密码长度不能少于6个字符'
      };
    }

    const applyTime = new Date();

    // 检查用户名是否已存在
    const existUser = await db.collection('users')
      .where({
        username: username
      })
      .get();

    if (existUser.data.length > 0) {
      return {
        code: 409,
        message: '用户名已存在'
      };
    }

    // 检查是否已有待审核的申请
    const existApplication = await db.collection('registrationApplications')
      .where({
        username: username,
        status: 'pending'
      })
      .get();

    if (existApplication.data.length > 0) {
      return {
        code: 409,
        message: '该用户名已有待审核的申请，请勿重复提交'
      };
    }

    // 检查该openid是否已有待审核申请
    const existPending = await db.collection('registrationApplications')
      .where({
        openid: userOpenid,
        status: 'pending'
      })
      .get();

    if (existPending.data.length > 0) {
      return {
        code: 409,
        message: '您已有待审核的申请，请耐心等待审核结果'
      };
    }

    // 检查该openid是否已有审核通过的用户
    const existApprovedUser = await db.collection('users')
      .where({
        openid: userOpenid,
        status: 'approved'
      })
      .get();

    if (existApprovedUser.data.length > 0) {
      return {
        code: 409,
        message: '您已完成注册，无需再次申请'
      };
    }

    // 密码加密
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // 1. 创建待审核申请记录
    const applicationResult = await db.collection('registrationApplications').add({
      data: {
        username: username,
        password: hashedPassword,
        nickname: nickname || null,
        avatarUrl: avatarUrl || null,
        openid: userOpenid,
        status: 'pending',
        applyTime: applyTime,
        reviewTime: null,
        reviewBy: null,
        rejectReason: null,
        formId: formId || null,
        appid: wxContext.APPID
      }
    });

    // 2. 同时在users集合创建待审核记录
    await db.collection('users').add({
      data: {
        username: username,
        password: hashedPassword,
        nickname: nickname || null,
        avatarUrl: avatarUrl || null,
        openid: userOpenid,
        role: role,
        status: 'pending',
        applicationId: applicationResult._id,
        createTime: applyTime,
        updateTime: applyTime,
        lastLoginTime: null,
        usernameSet: true
      }
    });

    return {
      code: 200,
      message: '申请已提交，请等待管理员审核',
      data: {
        applicationId: applicationResult._id,
        username: username,
        applyTime: applyTime,
        status: 'pending'
      }
    };

  } catch (err) {
    console.error('提交注册申请失败：', err);
    return {
      code: 500,
      message: '提交失败，服务器错误',
      error: err.message
    };
  }
};
