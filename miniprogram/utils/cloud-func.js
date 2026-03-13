// 云函数调用工具
function callFunction(name, data = {}) {
  return new Promise((resolve, reject) => {
    wx.cloud.callFunction({
      name,
      data,
      success: (res) => {
        if (res.result) {
          resolve(res.result);
        } else {
          resolve({});
        }
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
}

// 所有接口都通过 'server' 云函数调用
function sendSms(data) {
  return callFunction('server', {
    action: 'sendSms',
    data
  });
}

function uploadBase64(data) {
  return callFunction('server', {
    action: 'uploadBase64',
    data
  });
}

function submitDrone(data) {
  return callFunction('server', {
    action: 'submitDrone',
    data
  });
}

function getMyReport(data) {
  return callFunction('server', {
    action: 'getMyReport',
    data
  });
}

function getMyDrones(data) {
  return callFunction('server', {
    action: 'getMyDrones',
    data
  });
}

function getReportDetail(data) {
  return callFunction('server', {
    action: 'getReportDetail',
    data
  });
}

function submitFlightReport(data) {
  return callFunction('server', {
    action: 'submitFlightReport',
    data
  });
}

function getMyFlightReports(data) {
  return callFunction('server', {
    action: 'getMyFlightReports',
    data
  });
}

function getFlightReportsByAdmin(data) {
  return callFunction('server', {
    action: 'getFlightReportsByAdmin',
    data
  });
}

function getFlightReportDetail(data) {
  return callFunction('server', {
    action: 'getFlightReportDetail',
    data
  });
}

function adminLogin(data) {
  return callFunction('server', {
    action: 'adminLogin',
    data
  });
}

function getPendingDrones(data) {
  return callFunction('server', {
    action: 'getPendingDrones',
    data
  });
}

function getAllDrones(data) {
  return callFunction('server', {
    action: 'getAllDrones',
    data
  });
}

function approveDrone(data) {
  return callFunction('server', {
    action: 'approveDrone',
    data
  });
}

function getPendingFlightReports(data) {
  return callFunction('server', {
    action: 'getPendingFlightReports',
    data
  });
}

function getAllFlightReports(data) {
  return callFunction('server', {
    action: 'getAllFlightReports',
    data
  });
}

function getApprovalHistory(data) {
  return callFunction('server', {
    action: 'getApprovalHistory',
    data
  });
}

function getStatistics(data) {
  return callFunction('server', {
    action: 'getStatistics',
    data
  });
}

function getAdminList(data) {
  return callFunction('server', {
    action: 'getAdminList',
    data
  });
}

function addAdmin(data) {
  return callFunction('server', {
    action: 'addAdmin',
    data
  });
}

function updateAdmin(data) {
  return callFunction('server', {
    action: 'updateAdmin',
    data
  });
}

function resetAdminPassword(data) {
  return callFunction('server', {
    action: 'resetAdminPassword',
    data
  });
}

function userLogin(data) {
  return callFunction('server', {
    action: 'userLogin',
    data
  });
}

function getUserInfo(data) {
  return callFunction('server', {
    action: 'getUserInfo',
    data
  });
}

module.exports = {
  sendSms,
  uploadBase64,
  submitDrone,
  getMyReport,
  getMyDrones,
  getReportDetail,
  submitFlightReport,
  getMyFlightReports,
  getFlightReportsByAdmin,
  getFlightReportDetail,
  adminLogin,
  getPendingDrones,
  getAllDrones,
  approveDrone,
  getPendingFlightReports,
  getAllFlightReports,
  getApprovalHistory,
  getStatistics,
  getAdminList,
  addAdmin,
  updateAdmin,
  resetAdminPassword,
  userLogin,
  getUserInfo,
  // 禁飞区域相关
  checkNoFlyZone: (data) => callFunction('server', {
    action: 'checkNoFlyZone',
    data
  }),
  addNoFlyZone: (data) => callFunction('server', {
    action: 'addNoFlyZone',
    data
  }),
  getNoFlyZones: (data) => callFunction('server', {
    action: 'getNoFlyZones',
    data
  }),
  deleteNoFlyZone: (data) => callFunction('server', {
    action: 'deleteNoFlyZone',
    data
  })
};
