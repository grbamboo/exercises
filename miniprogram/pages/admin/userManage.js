// pages/admin/userManage.js
const app = getApp();

Page({
  data: {
    currentTab: 'users',
    users: [],
    questionBanks: [],
    overview: {},
    dailyStats: [],
    historyList: [],
    // 审核相关
    filterStatus: 'all',  // 筛选状态：all/pending/approved/rejected
    pendingCount: 0,      // 待审核数量
    applicationList: [],   // 待审核申请列表
    showApplicationModal: false,
    currentApplication: null,
    // 子管理员相关
    showSubAdminModal: false,
    selectedUser: null,
    subAdminPermissions: {
      userManagement: true,
      questionManagement: true,
      statistics: true,
      exportData: true
    }
  },

  onLoad() {
    // 检查管理员权限
    if (!app.globalData.isAdmin) {
      wx.showModal({
        title: '提示',
        content: '需要管理员权限才能访问此页面',
        showCancel: false,
        success: () => {
          wx.navigateBack();
        }
      });
      return;
    }

    // 检查用户管理权限（子管理员需要）
    if (!app.checkPermission('userManagement')) {
      wx.showModal({
        title: '提示',
        content: '您没有用户管理权限',
        showCancel: false,
        success: () => {
          wx.navigateBack();
        }
      });
      return;
    }

    // 加载数据
    this.loadData();
  },

  onShow() {
    // 页面显示时重新加载数据
    if (app.globalData.isAdmin && this.data.currentTab === 'users') {
      this.loadUsers();
      this.loadPendingCount();
    }
  },

  // 切换标签页
  switchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({ currentTab: tab });

    // 根据标签页加载对应数据
    if (tab === 'users') {
      this.loadUsers();
    } else if (tab === 'questions') {
      this.loadQuestionBanks();
    } else if (tab === 'statistics') {
      this.loadStatistics();
    }
  },

  // 加载数据
  loadData() {
    this.loadUsers();
    this.loadQuestionBanks();
    this.loadStatistics();
  },

  // 加载用户列表
  loadUsers() {
    console.log('========== loadUsers 开始 ==========');
    wx.cloud.callFunction({
      name: 'getStatistics',
      data: {
        type: 'userlist'
      }
    }).then(res => {
      console.log('loadUsers 返回:', JSON.stringify(res));
      if (res.result.code === 200) {
        let users = res.result.data;
        console.log('用户列表原始数据:', JSON.stringify(users.map(u => ({_id: u._id, username: u.username, status: u.status, applicationId: u.applicationId}))));
        console.log('当前筛选状态:', this.data.filterStatus);
        
        // 按状态筛选
        if (this.data.filterStatus !== 'all') {
          users = users.filter(user => user.status === this.data.filterStatus);
          console.log('筛选后用户数:', users.length);
        }
        
        this.setData({
          users: users
        });
        console.log('设置数据完成，用户数:', users.length);
      }
      console.log('========== loadUsers 结束 ==========');
    }).catch(err => {
      console.error('加载用户列表失败：', err);
    });
  },
  
  // 加载待审核数量
  loadPendingCount() {
    const db = wx.cloud.database();
    db.collection('registrationApplications')
      .where({
        status: 'pending'
      })
      .count()
      .then(res => {
        this.setData({
          pendingCount: res.total
        });
      })
      .catch(err => {
        console.error('加载待审核数量失败：', err);
      });
  },
  
  // 切换状态筛选
  onFilterChange(e) {
    const status = e.currentTarget.dataset.status;
    this.setData({
      filterStatus: status
    });
    this.loadUsers();
  },

  // 加载题库列表
  loadQuestionBanks() {
    wx.cloud.callFunction({
      name: 'getQuestions',
      data: {
        action: 'banks'
      }
    }).then(res => {
      if (res.result.code === 200) {
        this.setData({
          questionBanks: res.result.data
        });
      }
    }).catch(err => {
      console.error('加载题库列表失败：', err);
    });
  },

  // 加载统计数据
  loadStatistics() {
    console.log('========== loadStatistics 开始 ==========');
    console.log('1. 开始加载概览数据...');
    
    // 加载概览数据
    wx.cloud.callFunction({
      name: 'getStatistics',
      data: {
        type: 'overview'
      }
    }).then(res => {
      console.log('2. 概览数据返回:', JSON.stringify(res));
      if (res.result.code === 200) {
        console.log('3. 概览数据内容:', JSON.stringify(res.result.data));
        this.setData({
          overview: res.result.data
        });
      } else {
        console.error('4. 获取概览失败:', res.result.message);
      }
    }).catch(err => {
      console.error('5. 加载概览数据失败：', err);
    });

    console.log('6. 开始加载每日统计...');
    // 加载每日统计数据
    wx.cloud.callFunction({
      name: 'getStatistics',
      data: {
        type: 'daily'
      }
    }).then(res => {
      console.log('7. 每日统计返回:', JSON.stringify(res));
      if (res.result.code === 200) {
        console.log('8. 每日统计数据数量:', res.result.data.length);
        const stats = res.result.data.map(item => ({
          date: this.formatDate(item.date),
          totalQuestions: item.totalQuestions,
          correctQuestions: item.correctQuestions,
          accuracy: item.totalQuestions > 0
            ? Math.round((item.correctQuestions / item.totalQuestions) * 100)
            : 0
        }));

        console.log('9. 处理后每日统计:', JSON.stringify(stats));
        this.setData({
          dailyStats: stats
        });
      } else {
        console.error('10. 获取每日统计失败:', res.result.message);
      }
    }).catch(err => {
      console.error('11. 加载每日统计失败：', err);
    });

    console.log('12. 开始加载历史记录...');
    // 加载历史记录
    wx.cloud.callFunction({
      name: 'getStatistics',
      data: {
        type: 'history'
      }
    }).then(res => {
      console.log('13. 历史记录返回:', JSON.stringify(res));
      if (res.result.code === 200) {
        console.log('14. 历史记录数量:', res.result.data.length);
        const historyList = res.result.data.map(item => ({
          ...item,
          submitTimeStr: this.formatDateTime(item.submitTime)
        }));

        console.log('15. 处理后历史记录:', JSON.stringify(historyList));
        this.setData({
          historyList: historyList
        });
      } else if (res.result.code === 404) {
        console.log('16. 没有历史记录');
        this.setData({
          historyList: []
        });
      } else {
        console.error('17. 获取历史记录失败:', res.result.message);
      }
    }).catch(err => {
      console.error('18. 加载历史记录失败：', err);
    });
    
    console.log('========== loadStatistics 结束 ==========');
  },

  // 添加用户
  onAddUser() {
    wx.navigateTo({
      url: '/pages/admin/addUser/addUser'
    });
  },

  // 编辑用户
  onEditUser(e) {
    const user = e.currentTarget.dataset.user;
    wx.navigateTo({
      url: `/pages/admin/editUser/editUser?id=${user._id}&username=${user.username}&role=${user.role}`
    });
  },

  // 删除用户
  onDeleteUser(e) {
    const userId = e.currentTarget.dataset.id;

    wx.showModal({
      title: '确认删除',
      content: '确定要删除该用户吗？删除后无法恢复',
      success: (res) => {
        if (res.confirm) {
          wx.cloud.callFunction({
            name: 'deleteUser',
            data: {
              userId: userId
            }
          }).then(res => {
            if (res.result.code === 200) {
              wx.showToast({
                title: '删除成功',
                icon: 'success'
              });
              this.loadUsers();
            } else {
              wx.showToast({
                title: res.result.message || '删除失败',
                icon: 'none'
              });
            }
          }).catch(err => {
            console.error('删除用户失败：', err);
            wx.showToast({
              title: '删除失败，请重试',
              icon: 'none'
            });
          });
        }
      }
    });
  },

  // 提升为子管理员
  onUpgradeToSubAdmin(e) {
    const user = e.currentTarget.dataset.user;
    
    // 只能提升普通用户
    if (user.role !== 'user') {
      wx.showToast({
        title: '只能提升普通用户',
        icon: 'none'
      });
      return;
    }

    // 显示权限设置弹窗
    this.setData({
      showSubAdminModal: true,
      selectedUser: user,
      subAdminPermissions: {
        userManagement: true,
        questionManagement: true,
        statistics: true,
        exportData: true
      }
    });
  },

  // 关闭子管理员设置弹窗
  onCloseSubAdminModal() {
    this.setData({
      showSubAdminModal: false,
      selectedUser: null
    });
  },

  // 切换权限开关
  onPermissionChange(e) {
    const permission = e.currentTarget.dataset.permission;
    const checked = e.detail.value.length > 0;
    
    this.setData({
      [`subAdminPermissions.${permission}`]: checked
    });
  },

  // 确认提升为子管理员
  onConfirmUpgrade() {
    if (!this.data.selectedUser) return;

    // 检查是否至少选择了一项权限
    const permissions = this.data.subAdminPermissions;
    const hasAnyPermission = Object.values(permissions).some(v => v === true);
    if (!hasAnyPermission) {
      wx.showToast({
        title: '请至少选择一项权限',
        icon: 'none'
      });
      return;
    }

    wx.showLoading({ title: '处理中...' });

    wx.cloud.callFunction({
      name: 'upgradeToSubAdmin',
      data: {
        userId: this.data.selectedUser._id,
        permissions: permissions
      }
    }).then(res => {
      wx.hideLoading();

      if (res.result.code === 200) {
        wx.showToast({
          title: '已提升为子管理员',
          icon: 'success'
        });
        this.setData({
          showSubAdminModal: false,
          selectedUser: null
        });
        this.loadUsers();
      } else {
        wx.showToast({
          title: res.result.message || '操作失败',
          icon: 'none'
        });
      }
    }).catch(err => {
      wx.hideLoading();
      console.error('提升用户为子管理员失败：', err);
      wx.showToast({
        title: '操作失败，请重试',
        icon: 'none'
      });
    });
  },

  // 降级为普通用户
  onDemoteToUser(e) {
    const user = e.currentTarget.dataset.user;

    wx.showModal({
      title: '确认降级',
      content: `确定要将"${user.username}"降级为普通用户吗？`,
      success: (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '处理中...' });

          wx.cloud.callFunction({
            name: 'deleteSubAdmin',
            data: {
              userId: user._id
            }
          }).then(res => {
            wx.hideLoading();

            if (res.result.code === 200) {
              wx.showToast({
                title: '已降级为普通用户',
                icon: 'success'
              });
              this.loadUsers();
            } else {
              wx.showToast({
                title: res.result.message || '操作失败',
                icon: 'none'
              });
            }
          }).catch(err => {
            wx.hideLoading();
            console.error('降级用户失败：', err);
            wx.showToast({
              title: '操作失败，请重试',
              icon: 'none'
            });
          });
        }
      }
    });
  },

  // 通过申请
  onApprove(e) {
    const userId = e.currentTarget.dataset.id;
    const user = e.currentTarget.dataset.user;

    wx.showModal({
      title: '确认通过',
      content: `确定通过用户"${user.username || user.nickname}"的注册申请吗？`,
      success: (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '处理中...' });

          wx.cloud.callFunction({
            name: 'approveRegistration',
            data: {
              applicationId: userId
            }
          }).then(res => {
            wx.hideLoading();

            if (res.result.code === 200) {
              wx.showToast({
                title: '已通过',
                icon: 'success'
              });
              this.loadUsers();
              this.loadPendingCount();
            } else {
              wx.showToast({
                title: res.result.message || '操作失败',
                icon: 'none'
              });
            }
          }).catch(err => {
            wx.hideLoading();
            console.error('通过申请失败：', err);
            wx.showToast({
              title: '操作失败，请重试',
              icon: 'none'
            });
          });
        }
      }
    });
  },

  // 拒绝申请
  onReject(e) {
    const userId = e.currentTarget.dataset.id;
    const user = e.currentTarget.dataset.user;

    wx.showModal({
      title: '拒绝申请',
      content: '',
      placeholderText: `确定拒绝用户"${user.username || user.nickname}"的注册申请吗？`,
      editable: true,
      success: (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '处理中...' });

          wx.cloud.callFunction({
            name: 'rejectRegistration',
            data: {
              applicationId: userId,
              reason: res.content || '不符合注册条件'
            }
          }).then(res => {
            wx.hideLoading();

            if (res.result.code === 200) {
              wx.showToast({
                title: '已拒绝',
                icon: 'success'
              });
              this.loadUsers();
              this.loadPendingCount();
            } else {
              wx.showToast({
                title: res.result.message || '操作失败',
                icon: 'none'
              });
            }
          }).catch(err => {
            wx.hideLoading();
            console.error('拒绝申请失败：', err);
            wx.showToast({
              title: '操作失败，请重试',
              icon: 'none'
            });
          });
        }
      }
    });
  },

  // 导入题库
  onUploadBank() {
    wx.chooseMessageFile({
      count: 1,
      type: 'file',
      extension: ['xlsx', 'xls']
    }).then(res => {
      if (res.tempFiles.length > 0) {
        const tempFilePath = res.tempFiles[0].path;

        // 上传文件到云存储
        wx.cloud.uploadFile({
          cloudPath: `questions/${Date.now()}_${res.tempFiles[0].name}`,
          filePath: tempFilePath
        }).then(uploadRes => {
          const fileID = uploadRes.fileID;

          // 输入题库名称
          wx.showModal({
            title: '导入题库',
            editable: true,
            placeholderText: '请输入题库名称',
            success: (modalRes) => {
              if (modalRes.confirm && modalRes.content) {
                wx.showLoading({ title: '导入中...' });

                // 调用云函数导入
                wx.cloud.callFunction({
                  name: 'uploadQuestions',
                  data: {
                    fileID: fileID,
                    bankName: modalRes.content,
                    category: '通用'
                  }
                }).then(res => {
                  wx.hideLoading();

                  if (res.result.code === 200) {
                    wx.showToast({
                      title: `成功导入${res.result.data.questionCount}道题目`,
                      icon: 'success'
                    });
                    this.loadQuestionBanks();
                  } else {
                    wx.showToast({
                      title: res.result.message || '导入失败',
                      icon: 'none'
                    });
                  }
                }).catch(err => {
                  wx.hideLoading();
                  console.error('导入题库失败：', err);
                  wx.showToast({
                    title: '导入失败，请重试',
                    icon: 'none'
                  });
                });
              }
            }
          });
        });
      }
    }).catch(err => {
      console.error('选择文件失败：', err);
    });
  },

  // 下载模板
  onDownloadTemplate() {
    // 先显示格式说明
    wx.showModal({
      title: '导入模板格式说明',
      content: '模板格式：\n题目,类型,答案,选项A,选项B,选项C,选项D,解析,难度\n\n【单选题】答案填写选项字母(A/B/C/D)\n答案示例：A\n\n【多选题】答案填写所有正确选项(如:ABC)\n答案示例：ABC\n\n【判断题】答案填写true或false\n答案示例：true\n\n【填空题】答案填写在"答案"列，选项列留空\n答案示例：var,let,const\n\n【简答题】答案填写在"答案"列，选项列留空\n答案示例：var是函数作用域，let是块级作用域\n\n难度：简单、中等、困难\n\n提示：模板中已包含每种题型示例',
      confirmText: '下载模板',
      success: (res) => {
        if (res.confirm) {
          this.downloadTemplateFile();
        }
      }
    });
  },
  
  // 下载模板文件
  downloadTemplateFile() {
    wx.showLoading({ title: '生成模板...' });
    
    // 创建示例内容（带表头，每种类型一行，竖向排列）
    // 使用简单的CSV格式，不使用引号包裹（避免解析问题）
    const templateContent = 
      '题目,类型,答案,选项A,选项B,选项C,选项D,解析,难度\n' +
      '以下哪个是JavaScript数据类型？,单选,A,String,Number,Boolean,All of above,JavaScript基本数据类型,简单\n' +
      '下列哪些是JS基本数据类型？,多选,ABC,String,Number,Boolean,Object,String、Number、Boolean是基本类型,中等\n' +
      'JavaScript是一种弱类型语言,判断,true,正确,错误,无,无,弱类型语言指类型可以自动转换,简单\n' +
      'JavaScript中声明变量的关键字有哪些？,填空,var,let,const,无,无,var、let、const用于声明变量,中等\n' +
      '简述var和let的区别,简答,var是函数作用域，let是块级作用域,无,无,无,无,两者主要区别在于作用域不同,困难';

    const fileManager = wx.getFileSystemManager();
    // 使用.csv扩展名，微信会自动识别CSV格式
    const filePath = `${wx.env.USER_DATA_PATH}/questions_template.csv`;
    
    // 将内容转换为UTF-8 BOM格式（让Excel正确识别中文）
    const bom = '\ufeff';
    const contentWithBom = bom + templateContent;
    
    fileManager.writeFile({
      filePath: filePath,
      data: contentWithBom,
      encoding: 'utf-8',
      success: () => {
        wx.hideLoading();
        
        // 直接使用系统文件保存对话框（基础库2.19.0+）
        wx.saveFileToDisk({
          filePath: filePath,
          success: (res) => {
            wx.showToast({
              title: '保存成功',
              icon: 'success'
            });
          },
          fail: (err) => {
            console.error('保存失败：', err);
            // 如果用户取消保存，提示
            if (err.errMsg && err.errMsg.includes('cancel')) {
              // 用户取消，不做处理
            } else {
              wx.showToast({
                title: '保存失败',
                icon: 'none'
              });
            }
          }
        });
      },
      fail: (err) => {
        wx.hideLoading();
        console.error('生成模板失败：', err);
        wx.showToast({
          title: '生成模板失败',
          icon: 'none'
        });
      }
    });
  },
  
  // 保存到手机存储
  saveToDisk(filePath) {
    // 基础库2.19.0+支持wx.saveFileToDisk
    wx.saveFileToDisk({
      filePath: filePath,
      success: () => {
        wx.showToast({
          title: '保存成功',
          icon: 'success'
        });
      },
      fail: (err) => {
        console.error('保存失败：', err);
        // 如果失败，提示用户使用其他方式
        wx.showModal({
          title: '提示',
          content: '无法直接保存到手机，请点击右上角"..."选择"发送给朋友"或"用其他应用打开"',
          showCancel: false
        });
      }
    });
  },

  // 删除题库
  onDeleteBank(e) {
    const bankId = e.currentTarget.dataset.id;

    wx.showModal({
      title: '确认删除',
      content: '确定要删除该题库及其所有题目吗？删除后无法恢复',
      success: (res) => {
        if (res.confirm) {
          wx.cloud.callFunction({
            name: 'deleteQuestionBank',
            data: {
              bankId: bankId
            }
          }).then(res => {
            if (res.result.code === 200) {
              wx.showToast({
                title: '删除成功',
                icon: 'success'
              });
              this.loadQuestionBanks();
            } else {
              wx.showToast({
                title: res.result.message || '删除失败',
                icon: 'none'
              });
            }
          }).catch(err => {
            console.error('删除题库失败：', err);
            wx.showToast({
              title: '删除失败，请重试',
              icon: 'none'
            });
          });
        }
      }
    });
  },

  // 格式化日期
  formatDate(date) {
    const d = new Date(date);
    const month = d.getMonth() + 1;
    const day = d.getDate();
    return `${month}-${day}`;
  },

  // 格式化日期时间
  formatDateTime(date) {
    if (!date) return '';
    const d = new Date(date);
    const month = d.getMonth() + 1;
    const day = d.getDate();
    const hours = d.getHours().toString().padStart(2, '0');
    const minutes = d.getMinutes().toString().padStart(2, '0');
    return `${month}-${day} ${hours}:${minutes}`;
  }
});
