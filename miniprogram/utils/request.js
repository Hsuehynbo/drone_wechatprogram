// HTTP 请求工具
const { getServerUrl } = require('../config/config');

function request(url, options = {}) {
  const { method = 'GET', data = {} } = options;

  return new Promise((resolve, reject) => {
    wx.request({
      url: getServerUrl(url),
      method,
      data,
      header: {
        'content-type': 'application/json'
      },
      success: (res) => {
        resolve(res.data);
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
}

function post(url, data) {
  return request(url, {
    method: 'POST',
    data
  });
}

function get(url, data) {
  return request(url, {
    method: 'GET',
    data
  });
}

module.exports = {
  post,
  get
};
