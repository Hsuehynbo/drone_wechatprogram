// ==================== 配置区域 ====================
const CONFIG = {
  // 服务器地址
  SERVER_IP: '115.29.213.1',
  SERVER_PORT: 3000,
  USE_HTTPS: false
};

// 生成服务器地址
function getServerUrl(path) {
  const protocol = CONFIG.USE_HTTPS ? 'https' : 'http';
  const port = (CONFIG.USE_HTTPS && CONFIG.SERVER_PORT === 443) ? '' : `:${CONFIG.SERVER_PORT}`;
  return `${protocol}://${CONFIG.SERVER_IP}${port}${path}`;
}

module.exports = {
  CONFIG,
  getServerUrl
};
