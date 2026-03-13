// 微信云开发云函数 - 无人机登记系统
// 使用云数据库替代 MySQL

const cloud = require('wx-server-sdk');
const crypto = require('crypto');

// 初始化云开发
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV // 使用当前云环境
});

const db = cloud.database();
const _ = db.command;

// MD5 加密函数
function md5(text) {
  return crypto.createHash('md5').update(text).digest('hex');
}

// 配置
const CONFIG = {
  SMS_TEMPLATE_ID: 'jNnZvg7KRYutJ7aC2iYVrw', // 验证码短信模板
  SMS_DRONE_NOTIFY_TEMPLATE: '2e1AIhVRQKypf99KWagaIw', // 新无人机登记通知管理员模板
  SMS_FLIGHT_NOTIFY_TEMPLATE: 'Q84vsnjwSj2uu0Bg0cylpA', // 新飞行报备通知管理员模板
  SMS_USER_APPROVAL_TEMPLATE: 'CE6RgGrWSVudKw8zqfogiQ', // 用户审批结果通知短信模板
  SUBSCRIBE_APPROVAL_TEMPLATE: 'E8wdD0Bqs8oEJzmKW1dNv_7FRdMCeFqC', // 审核结果提醒订阅模板
  
  // 派出所管辖范围配置
  POLICE_STATIONS: {
    chengbei: {
      name: '城北派出所',
      towns: ['浮云街道', '凤凰山街道', '安溪畲族乡', '雾溪畲族乡', '赤石乡']
    },
    chengnan: {
      name: '城南派出所',
      towns: ['元和街道', '白龙山街道']
    },
    meiyuan: {
      name: '梅源派出所',
      towns: ['崇头镇']
    },
    shitang: {
      name: '石塘派出所',
      towns: ['石塘镇']
    },
    jinshuitan: {
      name: '紧水滩派出所',
      towns: ['紧水滩镇']
    }
  }
};

// 乡镇名称 -> ID 映射表（避免依赖 town 集合查询）
const TOWN_NAME_ID_MAP = {
  '浮云街道': 1,
  '元和街道': 2,
  '白龙山街道': 3,
  '凤凰山街道': 4,
  '安溪畲族乡': 5,
  '雾溪畲族乡': 6,
  '紧水滩镇': 7,
  '石塘镇': 8,
  '崇头镇': 9,
  '赤石乡': 10
};

// 云函数入口
exports.main = async (event, context) => {
  const { action, data } = event;
  const wxContext = cloud.getWXContext();
  
  try {
    switch (action) {
      // ==================== 用户端接口 ====================
      case 'sendSms':
        return await sendSms(data);
      
      case 'uploadBase64':
        return await uploadBase64(data);
      
      case 'submitDrone':
        return await submitDrone(data);
      
      case 'getMyReport':
        return await getMyReport(data);
      
      case 'getMyDrones':
        return await getMyDrones(data);
      
      case 'getReportDetail':
        return await getReportDetail(data);
      
      // ==================== 飞行报备接口 ====================
      case 'submitFlightReport':
        return await submitFlightReport(data);
      
      case 'getMyFlightReports':
        return await getMyFlightReports(data);
      
      case 'getFlightReportsByAdmin':
        return await getFlightReportsByAdmin(data);
      
      case 'getFlightReportDetail':
        return await getFlightReportDetail(data);
      
      // ==================== 管理员接口 ====================
      case 'adminLogin':
        return await adminLogin(data, wxContext);
      
      case 'getPendingDrones':
        return await getPendingDrones(data);
      
      case 'getAllDrones':
        return await getAllDrones(data);
      
      case 'approveDrone':
        return await approveDrone(data);
      
      case 'getPendingFlightReports':
        return await getPendingFlightReports(data);
      
      case 'getAllFlightReports':
        return await getAllFlightReports(data);
      
      case 'getApprovalHistory':
        return await getApprovalHistory(data);
      
      case 'getStatistics':
        return await getStatistics(data);
      
      // ==================== 超级管理员接口 ====================
      case 'getAdminList':
        return await getAdminList(data);
      
      case 'addAdmin':
        return await addAdmin(data);
      
      case 'updateAdmin':
        return await updateAdmin(data);

      case 'deleteAdmin':
        return await deleteAdmin(data);

      case 'resetAdminPassword':
        return await resetAdminPassword(data);

      case 'initPoliceAdmins':
        return await initPoliceAdmins(data);

      case 'getPoliceStationConfig':
        return await getPoliceStationConfig(data);

      case 'fixAdminTownRelations':
        return await fixAdminTownRelations(data);

      case 'fixFlightReportTownId':
        return await fixFlightReportTownId(data);

      case 'fixApprovalLogTownId':
        return await fixApprovalLogTownId(data);

      case 'fixDroneTownIdDuplicate':
        return await fixDroneTownIdDuplicate(data);

      case 'addNoFlyZone':
        return await addNoFlyZone(data);

      case 'getNoFlyZones':
        return await getNoFlyZones(data);

      case 'deleteNoFlyZone':
        return await deleteNoFlyZone(data);

      case 'checkNoFlyZone':
        return await checkNoFlyZone(data);

      // ==================== 用户登录接口 ====================
      case 'userLogin':
        return await userLogin(data, wxContext);
      
      case 'getUserInfo':
        return await getUserInfo(data);
      
      default:
        return { code: -1, msg: '未知的操作类型' };
    }
  } catch (err) {
    console.error('云函数执行错误:', err);
    return { code: -1, msg: '服务器错误：' + err.message };
  }
};

// ==================== 工具函数 ====================

// 生成验证码
function generateCode() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// MD5 加密函数
function md5(str) {
  return crypto.createHash('md5').update(str).digest('hex');
}

// HTTPS 请求封装
function httpsRequest(options, data) {
  return new Promise((resolve, reject) => {
    const https = require('https');
    const req = https.request({
      hostname: options.hostname,
      path: options.path,
      method: options.method || 'GET',
      headers: options.headers || {}
    }, (res) => {
      let body = '';
      res.on('data', (chunk) => body += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (e) {
          resolve({ code: -1, msg: '解析响应失败: ' + body });
        }
      });
    });
    req.on('error', reject);
    if (data) {
      req.write(JSON.stringify(data));
    }
    req.end();
  });
}


// 转换图片路径为完整URL
function convertToUrl(path) {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }
  return path;
}

// 向指定乡镇的管辖管理员发短信通知（不传参数，模板内容已在平台写好）
async function sendAdminNotifySms(townName, smsTemplateId) {
  try {
    const townId = TOWN_NAME_ID_MAP[townName] || null;
    if (!townId) {
      console.warn('sendAdminNotifySms: 未找到乡镇', townName);
      return;
    }
    // 查出管辖该乡镇的所有普通管理员
    const relationResult = await db.collection('admin_town_relation')
      .where({ town_id: townId })
      .get();
    if (relationResult.data.length === 0) return;

    const adminIds = relationResult.data.map(r => r.admin_id);
    const adminResult = await db.collection('admin_user')
      .where({ id: _.in(adminIds), status: 1 })
      .get();

    const phones = [...new Set(adminResult.data.map(a => a.phone).filter(p => p))];

    for (const phone of phones) {
      await httpsRequest({
        method: 'POST',
        hostname: 'push.spug.cc',
        path: `/sms/${smsTemplateId}`,
        headers: { 'Content-Type': 'application/json' }
      }, { to: phone });
    }
    console.log(`✅ 已发短信通知管理员，乡镇：${townName}，发送手机号：${phones.join(',')}`);
  } catch (e) {
    console.error('sendAdminNotifySms 失败：', e);
  }
}

// 发送订阅消息给用户（审批结果通知）
async function sendSubscribeMessage(openid, approvalResult, userName, rejectReason) {
  try {
    if (!openid) return;
    await cloud.openapi.subscribeMessage.send({
      touser: openid,
      templateId: CONFIG.SUBSCRIBE_APPROVAL_TEMPLATE,
      page: 'pages/myReport/myReport',
      data: {
        phrase5: { value: approvalResult },  // 审核结果
        name10: { value: userName || '用户' }, // 姓名
        thing12: { value: rejectReason || '无' } // 拒绝理由
      }
    });
    console.log(`✅ 订阅消息已发送，openid：${openid}`);
  } catch (e) {
    console.error('sendSubscribeMessage 失败：', e);
  }
}

// ==================== 用户端接口 ====================

// 发送短信验证码
async function sendSms(data) {
  const { phone } = data;
  
  if (!phone) {
    return { code: -1, msg: '请输入手机号' };
  }
  
  if (!/^1[3-9]\d{9}$/.test(phone)) {
    return { code: -1, msg: '手机号格式不正确' };
  }
  
  const code = generateCode();

  console.log(`📱 准备发送验证码：${phone} - ${code}`);

  const requestData = {
    name: "推送助手",
    code: code,
    number: 3,
    to: phone
  };

  const response = await httpsRequest({
    method: 'POST',
    hostname: 'push.spug.cc',
    path: `/sms/${CONFIG.SMS_TEMPLATE_ID}`,
    headers: { 'Content-Type': 'application/json' }
  }, requestData);
  
  // 存储验证码到云数据库
  await db.collection('sms_codes').add({
    data: {
      phone: phone,
      code: code,
      create_time: db.serverDate(),
      expire_time: new Date(Date.now() + 3 * 60 * 1000)
    }
  });
  
  console.log(`✅ 验证码已存储：${phone} - ${code}`);
  
  const isSuccess = response.msg && response.msg.includes('成功');
  
  if (isSuccess) {
    return { code: 0, msg: '验证码发送成功' };
  } else if (response.code === 204) {
    console.log(`⚠️ 短信未触发，但验证码已生成（测试模式）`);
    console.log(`╔═══════════════════════════════════════╗`);
    console.log(`║   【验证码】 ${code}                    ║`);
    console.log(`║   手机号: ${phone}                      ║`);
    console.log(`╚═══════════════════════════════════════╝`);
    return { code: 0, msg: '验证码已生成（请查看服务器控制台）' };
  } else {
    return { code: -1, msg: '验证码发送失败: ' + (response.msg || '未知错误') };
  }
}

// 图片上传接口（Base64方式）
async function uploadBase64(data) {
  const { base64, filename } = data;
  
  if (!base64 || !filename) {
    return { code: -1, msg: '参数不完整' };
  }
  
  try {
    // 使用云存储上传
    const cloudPath = `drone/${Date.now()}_${filename}`;
    const result = await cloud.uploadFile({
      cloudPath: cloudPath,
      fileContent: Buffer.from(base64.replace(/^data:image\/\w+;base64,/, ''), 'base64')
    });
    
    console.log(`✅ 图片上传成功：${cloudPath}`);
    return { code: 0, path: result.fileID };
  } catch (err) {
    console.log(`❌ 图片上传失败：${err.message}`);
    return { code: -1, msg: '图片上传失败：' + err.message };
  }
}

// 提交无人机登记
async function submitDrone(data) {
  const {
    id,
    user_id, owner_type, name, id_card, contact_name, contact_id_card,
    town_id, town, phone, uom_id, uom_status, drone_brand, drone_model,
    platform_type, weight_category, sn, flight_controller_sn,
    insurance_status, insurance_end_date, use_purpose, purpose_category, address,
    drone_img_url, drone_sn_img_url, uom_screenshot_url
  } = data;

  // 基础校验 - 不再需要身份证照片和身份证号
  if (!owner_type || !name || !town || !phone || !sn || !use_purpose || !address || !drone_img_url || !drone_sn_img_url || !uom_screenshot_url) {
    return { code: -1, msg: '所有必填项均需填写完整' };
  }

  // 如果是编辑模式，更新已有记录
  if (id) {
    const updateData = {
      owner_type, name, id_card, contact_name, contact_id_card,
      town_id, town, phone, uom_id, uom_status,
      drone_brand, drone_model, platform_type, weight_category, sn, flight_controller_sn,
      insurance_status, insurance_end_date, use_purpose, purpose_category, address,
      drone_img_url, drone_sn_img_url, uom_screenshot_url,
      approval_status: 0,  // 重置为待审批
      approval_remark: ''  // 清空拒绝原因
    };

    await db.collection('drone_realname_registry').doc(id).update({ data: updateData });

    console.log(`✅ 更新成功！`);

    // 异步发短信通知管辖该乡镇的管理员（不阻塞返回）
    sendAdminNotifySms(town, CONFIG.SMS_DRONE_NOTIFY_TEMPLATE).catch(() => {});

    return { code: 0, msg: '✅ 申请已更新，请等待审批' };
  }

  // 检查SN码是否已存在
  const existingResult = await db.collection('drone_realname_registry')
    .where({ sn: sn })
    .get();

  if (existingResult.data.length > 0) {
    return { code: -1, msg: '该SN码已登记过，请勿重复提交' };
  }

  // 插入记录
  const insertData = {
    user_id, owner_type, name, id_card, contact_name, contact_id_card,
    town_id, town, phone, uom_id, uom_status,
    drone_brand, drone_model, platform_type, weight_category, sn, flight_controller_sn,
    insurance_status, insurance_end_date, use_purpose, purpose_category, address,
    drone_img_url, drone_sn_img_url, uom_screenshot_url,
    approval_status: 0,
    create_time: db.serverDate()
  };

  const insertResult = await db.collection('drone_realname_registry').add({ data: insertData });
  const recordId = insertResult._id;

  console.log(`✅ 登记成功！`);

  // 异步发短信通知管辖该乡镇的管理员（不阻塞返回）
  sendAdminNotifySms(town, CONFIG.SMS_DRONE_NOTIFY_TEMPLATE).catch(() => {});

  return { code: 0, msg: '✅ 无人机实名登记成功，请等待审批' };
}

// 获取我的登记列表
async function getMyReport(data) {
  const { user_id, id_card } = data;
  
  let whereCondition = {};
  if (user_id) {
    whereCondition.user_id = user_id;
  } else if (id_card) {
    whereCondition.id_card = id_card;
  } else {
    return { code: -1, msg: '请传入用户ID或身份证号' };
  }
  
  const result = await db.collection('drone_realname_registry')
    .where(whereCondition)
    .orderBy('create_time', 'desc')
    .get();
  
  // 转换图片路径
  const dataList = result.data.map(item => ({
    ...item,
    id: item._id, // 添加 id 字段，用于详情页查询
    id_card_front_url: convertToUrl(item.id_card_front_url),
    id_card_back_url: convertToUrl(item.id_card_back_url),
    drone_img_url: convertToUrl(item.drone_img_url),
    drone_sn_img_url: convertToUrl(item.drone_sn_img_url)
  }));
  
  return { code: 0, data: dataList };
}

// 获取我的无人机登记列表
async function getMyDrones(data) {
  const { user_id } = data;
  
  if (!user_id) {
    return { code: -1, msg: '请传入用户ID' };
  }
  
  const result = await db.collection('drone_realname_registry')
    .where({ user_id: user_id })
    .orderBy('create_time', 'desc')
    .get();
  
  const dataList = result.data.map(item => ({
    ...item,
    id: item._id, // 添加 id 字段，用于详情页查询
    id_card_front_url: convertToUrl(item.id_card_front_url),
    id_card_back_url: convertToUrl(item.id_card_back_url),
    drone_img_url: convertToUrl(item.drone_img_url),
    drone_sn_img_url: convertToUrl(item.drone_sn_img_url),
    uom_screenshot_url: convertToUrl(item.uom_screenshot_url),
    create_time: item.create_time ? new Date(item.create_time).toLocaleString('zh-CN') : ''
  }));
  
  return { code: 0, data: dataList };
}

// 获取登记详情
async function getReportDetail(data) {
  const { id } = data;

  if (!id) {
    return { code: -1, msg: '请传入报备ID' };
  }

  const result = await db.collection('drone_realname_registry')
    .doc(id)
    .get();

  if (!result.data) {
    return { code: -1, msg: '未找到该记录' };
  }

  const item = result.data;

  // 转换云存储路径为临时URL
  const getTempUrl = async (path) => {
    if (!path) return '';
    if (path.startsWith('http://') || path.startsWith('https://')) {
      return path;
    }
    if (path.startsWith('cloud://')) {
      try {
        const cloudPath = path.substring(8);
        const urlResult = await cloud.getTempFileURL({
          fileList: [cloudPath]
        });
        if (urlResult.fileList && urlResult.fileList.length > 0) {
          return urlResult.fileList[0].tempFileURL;
        }
      } catch (err) {
        console.log('获取临时URL失败:', err);
      }
    }
    return path;
  };

  const [idCardFrontUrl, idCardBackUrl, droneImgUrl, droneSnImgUrl, uomScreenshotUrl] = await Promise.all([
    getTempUrl(item.id_card_front_url),
    getTempUrl(item.id_card_back_url),
    getTempUrl(item.drone_img_url),
    getTempUrl(item.drone_sn_img_url),
    getTempUrl(item.uom_screenshot_url)
  ]);

  const responseData = {
    ...item,
    id: item._id,
    id_card_front_url: idCardFrontUrl,
    id_card_back_url: idCardBackUrl,
    drone_img_url: droneImgUrl,
    drone_sn_img_url: droneSnImgUrl,
    uom_screenshot_url: uomScreenshotUrl
  };

  return { code: 0, data: responseData };
}

// ==================== 飞行报备接口 ====================

// 提交飞行报备
async function submitFlightReport(data) {
  const {
    user_id, user_name, user_id_card, user_phone, user_town,
    drone_id, drone_type, drone_sn,
    flight_address, flight_latitude, flight_longitude,
    flight_date, flight_start_time, flight_end_time,
    flight_height, flight_purpose, flight_remark
  } = data;

  console.log('=== submitFlightReport 收到的数据 ===');
  console.log('完整数据对象:', JSON.stringify(data, null, 2));
  console.log('user_id:', user_id, '类型:', typeof user_id);
  console.log('user_name:', user_name, '类型:', typeof user_name, '长度:', user_name ? user_name.length : 'N/A');
  console.log('user_id_card:', user_id_card, '类型:', typeof user_id_card, '长度:', user_id_card ? user_id_card.length : 'N/A');
  console.log('user_phone:', user_phone, '类型:', typeof user_phone, '长度:', user_phone ? user_phone.length : 'N/A');
  console.log('user_town:', user_town, '类型:', typeof user_town, '长度:', user_town ? user_town.length : 'N/A');
  console.log('drone_id:', drone_id, '类型:', typeof drone_id);
  console.log('drone_type:', drone_type, '类型:', typeof drone_type, '长度:', drone_type ? drone_type.length : 'N/A');
  console.log('drone_sn:', drone_sn, '类型:', typeof drone_sn, '长度:', drone_sn ? drone_sn.length : 'N/A');
  console.log('flight_address:', flight_address, '类型:', typeof flight_address, '长度:', flight_address ? flight_address.length : 'N/A');
  console.log('flight_latitude:', flight_latitude, '类型:', typeof flight_latitude);
  console.log('flight_longitude:', flight_longitude, '类型:', typeof flight_longitude);
  console.log('flight_date:', flight_date, '类型:', typeof flight_date, '长度:', flight_date ? flight_date.length : 'N/A');
  console.log('flight_start_time:', flight_start_time, '类型:', typeof flight_start_time, '长度:', flight_start_time ? flight_start_time.length : 'N/A');
  console.log('flight_end_time:', flight_end_time, '类型:', typeof flight_end_time, '长度:', flight_end_time ? flight_end_time.length : 'N/A');
  console.log('flight_height:', flight_height, '类型:', typeof flight_height);
  console.log('flight_purpose:', flight_purpose, '类型:', typeof flight_purpose, '长度:', flight_purpose ? flight_purpose.length : 'N/A');
  console.log('flight_remark:', flight_remark, '类型:', typeof flight_remark);

  // 空字符串也视为无效
  const isEmpty = (val) => val === null || val === undefined || val === '' || val === 'undefined';

  // 注意：user_id_card 可能不存在或为空，不作为必填项检查
  if (isEmpty(user_name) || isEmpty(user_phone) || isEmpty(user_town) ||
      isEmpty(drone_id) || isEmpty(drone_type) || isEmpty(drone_sn) ||
      isEmpty(flight_address) || isEmpty(flight_date) || isEmpty(flight_start_time) || isEmpty(flight_end_time) ||
      isEmpty(flight_height) || isEmpty(flight_purpose)) {
    console.log('=== 必填项检查失败 ===');
    if (isEmpty(user_name)) console.log('❌ 缺少: user_name');
    // if (isEmpty(user_id_card)) console.log('❌ 缺少: user_id_card'); // 身份证号改为非必填
    if (isEmpty(user_phone)) console.log('❌ 缺少: user_phone');
    if (isEmpty(user_town)) console.log('❌ 缺少: user_town');
    if (isEmpty(drone_id)) console.log('❌ 缺少: drone_id');
    if (isEmpty(drone_type)) console.log('❌ 缺少: drone_type');
    if (isEmpty(drone_sn)) console.log('❌ 缺少: drone_sn');
    if (isEmpty(flight_address)) console.log('❌ 缺少: flight_address');
    if (isEmpty(flight_date)) console.log('❌ 缺少: flight_date');
    if (isEmpty(flight_start_time)) console.log('❌ 缺少: flight_start_time');
    if (isEmpty(flight_end_time)) console.log('❌ 缺少: flight_end_time');
    if (isEmpty(flight_height)) console.log('❌ 缺少: flight_height');
    if (isEmpty(flight_purpose)) console.log('❌ 缺少: flight_purpose');
    return { code: -1, msg: '所有必填项不能为空' };
  }

  // 经纬度可以为空（用户可能只选择地址）
  const validFlightLatitude = flight_latitude && flight_latitude !== '' ? Number(flight_latitude) : null;
  const validFlightLongitude = flight_longitude && flight_longitude !== '' ? Number(flight_longitude) : null;

  // 获取乡镇ID（优先用内置映射表，不依赖数据库查询）
  let townId = TOWN_NAME_ID_MAP[user_town] || null;
  if (!townId) {
    // 兜底：尝试查数据库
    townId = await getTownId(user_town);
  }
  if (!townId) {
    console.warn('⚠️ 未找到对应的乡镇ID，town:', user_town);
    townId = null;
  }

  const insertData = {
    user_id: user_id || null,
    user_name, user_id_card, user_phone, user_town_id: townId, user_town,
    drone_id, drone_type, drone_sn,
    flight_address, flight_latitude: validFlightLatitude, flight_longitude: validFlightLongitude,
    flight_date, flight_start_time, flight_end_time,
    flight_height, flight_purpose, flight_remark: flight_remark || '',
    report_status: 1,
    create_time: db.serverDate()
  };

  console.log('=== 准备插入数据库的数据 ===');
  console.log(JSON.stringify(insertData, null, 2));

  try {
    await db.collection('flight_report').add({ data: insertData });
    console.log(`✅ 飞行报备成功！`);

    // 异步发短信通知管辖该乡镇的管理员（不阻塞返回）
    sendAdminNotifySms(user_town, CONFIG.SMS_FLIGHT_NOTIFY_TEMPLATE).catch(() => {});

    return { code: 0, msg: '飞行报备提交成功' };
  } catch (err) {
    console.error('❌ 数据库插入失败：', err);
    return { code: -1, msg: '数据库操作失败：' + err.message };
  }
}

// 获取我的飞行报备列表
async function getMyFlightReports(data) {
  const { user_id, id_card, status } = data;
  
  let whereCondition = {};
  if (user_id) {
    whereCondition.user_id = user_id;
  } else if (id_card) {
    whereCondition.user_id_card = id_card;
  } else {
    return { code: -1, msg: '请传入用户ID或身份证号' };
  }
  
  if (status !== undefined && status !== '') {
    whereCondition.report_status = parseInt(status);
  }
  
  const result = await db.collection('flight_report')
    .where(whereCondition)
    .orderBy('create_time', 'desc')
    .get();
  
  return { code: 0, data: result.data };
}

// 管理员获取飞行报备列表
async function getFlightReportsByAdmin(data) {
  const { adminId, roleType, townIds, page = 1, pageSize = 20 } = data;
  
  let whereCondition = {};
  
  if (roleType === 2 && townIds && townIds.length > 0) {
    const townNames = townIds.map(id => {
      return Object.keys(TOWN_NAME_ID_MAP).find(name => TOWN_NAME_ID_MAP[name] === id) || '';
    }).filter(n => n);
    whereCondition = _.or([
      { user_town_id: _.in(townIds) },
      { user_town: _.in(townNames) }
    ]);
  }
  
  // 先获取总数
  const countResult = await db.collection('flight_report')
    .where(whereCondition)
    .count();
  
  // 获取分页数据
  const dataResult = await db.collection('flight_report')
    .where(whereCondition)
    .orderBy('create_time', 'desc')
    .skip((page - 1) * pageSize)
    .limit(pageSize)
    .get();

  const dataList = dataResult.data.map(item => ({
    ...item,
    id: item._id, // 添加 id 字段
    user_town_name: item.user_town_name || ''
  }));
  
  return {
    code: 0,
    data: {
      list: dataList,
      total: countResult.total,
      page: page,
      pageSize: pageSize
    }
  };
}

// 获取飞行报备详情
async function getFlightReportDetail(data) {
  const { id } = data;
  
  if (!id) {
    return { code: -1, msg: '请传入报备ID' };
  }
  
  const result = await db.collection('flight_report').doc(id).get();

  if (!result.data) {
    return { code: -1, msg: '未找到该报备记录' };
  }

  const item = result.data;
  const responseData = {
    ...item,
    id: item._id // 添加 id 字段
  };

  return { code: 0, data: responseData };
}

// ==================== 管理员接口 ====================

// 管理员登录
async function adminLogin(data, wxContext) {
  const { username, password } = data;

  if (!username || !password) {
    return { code: -1, msg: '用户名和密码不能为空' };
  }

  const passwordMd5 = md5(password);

  const result = await db.collection('admin_user')
    .where({
      username: username,
      password: passwordMd5,
      status: 1
    })
    .get();

  if (result.data.length === 0) {
    return { code: -1, msg: '用户名或密码错误' };
  }

  const admin = result.data[0];

  // 更新最后登录时间和openid
  await db.collection('admin_user').doc(admin._id).update({
    data: {
      last_login_time: db.serverDate(),
      openid: wxContext.OPENID
    }
  });

  // 获取管理的乡镇ID列表
  let managedTowns = [];
  if (admin.role_type === 2) {
    const relationResult = await db.collection('admin_town_relation')
      .where({ admin_id: admin.id })
      .get();

    if (relationResult.data.length > 0) {
      managedTowns = relationResult.data.map(r => r.town_id);
    }
  }

  return {
    code: 0,
    msg: '登录成功',
    data: {
      adminId: admin.id,
      username: admin.username,
      realName: admin.real_name,
      phone: admin.phone,
      roleType: admin.role_type,
      managedTowns: managedTowns,
      openid: admin.openid || wxContext.OPENID
    }
  };
}

// 获取待审批的无人机登记列表
async function getPendingDrones(data) {
  const { adminId, roleType, townIds } = data;
  
  let whereCondition = { approval_status: 0 };
  
  if (roleType === 2 && townIds && townIds.length > 0) {
    whereCondition.town_id = _.in(townIds);
  }
  
  const result = await db.collection('drone_realname_registry')
    .where(whereCondition)
    .orderBy('create_time', 'desc')
    .get();

  const dataList = result.data.map(item => ({
    ...item,
    id: item._id, // 添加 id 字段
    id_card_front_url: convertToUrl(item.id_card_front_url),
    id_card_back_url: convertToUrl(item.id_card_back_url),
    drone_img_url: convertToUrl(item.drone_img_url),
    drone_sn_img_url: convertToUrl(item.drone_sn_img_url),
    uom_screenshot_url: convertToUrl(item.uom_screenshot_url)
  }));

  return { code: 0, data: dataList };
}

// 获取所有无人机登记（分页）
async function getAllDrones(data) {
  const { page = 1, pageSize = 10, status, keyword, roleType, townIds } = data;
  
  let whereCondition = {};
  
  if (status !== undefined && status !== '') {
    whereCondition.approval_status = parseInt(status);
  }
  
  if (keyword) {
    const keywordPattern = db.RegExp({
      regexp: keyword,
      options: 'i'
    });
    whereCondition = _.or([
      { name: keywordPattern },
      { id_card: keywordPattern },
      { sn: keywordPattern }
    ]);
  }
  
  if (roleType === 2 && townIds && townIds.length > 0) {
    whereCondition.town_id = _.in(townIds);
  }
  
  // 获取总数
  const countResult = await db.collection('drone_realname_registry')
    .where(whereCondition)
    .count();
  
  // 获取分页数据
  const dataResult = await db.collection('drone_realname_registry')
    .where(whereCondition)
    .orderBy('create_time', 'desc')
    .skip((page - 1) * pageSize)
    .limit(pageSize)
    .get();
  
  const dataList = dataResult.data.map(item => ({
    ...item,
    id: item._id, // 添加 id 字段
    id_card_front_url: convertToUrl(item.id_card_front_url),
    id_card_back_url: convertToUrl(item.id_card_back_url),
    drone_img_url: convertToUrl(item.drone_img_url),
    drone_sn_img_url: convertToUrl(item.drone_sn_img_url)
  }));
  
  return {
    code: 0,
    data: {
      list: dataList,
      total: countResult.total,
      page: page,
      pageSize: pageSize
    }
  };
}

// 审批无人机登记
async function approveDrone(data) {
  const { id, adminId, adminName, action, remark } = data;
  
  if (!id || !adminId || !action) {
    return { code: -1, msg: '缺少必要参数' };
  }
  
  if (action !== 'approve' && action !== 'reject') {
    return { code: -1, msg: '审批动作无效' };
  }
  
  const approvalStatus = action === 'approve' ? 1 : 2;
  
  // 更新审批状态
  await db.collection('drone_realname_registry').doc(id).update({
    data: {
      approval_status: approvalStatus,
      approval_time: db.serverDate(),
      approval_remark: remark || ''
    }
  });

  // 从被审批的登记记录中获取乡镇信息，不依赖前端传参
  let resolvedTownId = null;
  let resolvedTownName = null;
  try {
    const droneRecord = await db.collection('drone_realname_registry').doc(id).get();
    const townName = droneRecord.data.town || '';
    resolvedTownName = townName;
    resolvedTownId = TOWN_NAME_ID_MAP[townName] || null;
  } catch (e) {
    console.warn('获取登记记录乡镇信息失败', e);
  }

  // 记录审批日志
  await db.collection('approval_log').add({
    data: {
      approve_type: 'drone',
      record_id: id,
      town_id: resolvedTownId,
      town_name: resolvedTownName,
      admin_id: adminId,
      admin_name: adminName,
      action: action,
      remark: remark || '',
      create_time: db.serverDate()
    }
  });

  // 异步发短信通知用户审批结果
  try {
    const droneRecord = await db.collection('drone_realname_registry').doc(id).get();
    const drone = droneRecord.data;
    // 直接给用户手机号发短信
    if (drone.phone) {
      await httpsRequest({
        method: 'POST',
        hostname: 'push.spug.cc',
        path: `/sms/${CONFIG.SMS_USER_APPROVAL_TEMPLATE}`,
        headers: { 'Content-Type': 'application/json' }
      }, { to: drone.phone });
      console.log(`✅ 审批结果短信已发送，手机号：${drone.phone}`);
    }
  } catch (e) {
    console.warn('发送审批结果短信失败：', e);
  }

  return { code: 0, msg: action === 'approve' ? '审批通过' : '已拒绝' };
}

// 获取待审批的飞行报备
async function getPendingFlightReports(data) {
  const { adminId, roleType, townIds } = data;
  
  let whereCondition = { report_status: 0 };
  
  if (roleType === 2 && townIds && townIds.length > 0) {
    // 根据 townIds 反查乡镇名称，同时兼容 user_town_id 和 user_town 两种字段
    const townNames = townIds.map(id => {
      return Object.keys(TOWN_NAME_ID_MAP).find(name => TOWN_NAME_ID_MAP[name] === id) || '';
    }).filter(n => n);
    whereCondition = _.and([
      { report_status: 0 },
      _.or([
        { user_town_id: _.in(townIds) },
        { user_town: _.in(townNames) }
      ])
    ]);
  }
  
  const result = await db.collection('flight_report')
    .where(whereCondition)
    .orderBy('create_time', 'desc')
    .get();
  
  return { code: 0, data: result.data };
}

// 获取所有飞行报备（分页）
async function getAllFlightReports(data) {
  const { page = 1, pageSize = 10, status, keyword, roleType, townIds } = data;
  
  let whereCondition = {};
  
  if (status !== undefined && status !== '') {
    whereCondition.report_status = parseInt(status);
  }
  
  if (keyword) {
    const keywordPattern = db.RegExp({
      regexp: keyword,
      options: 'i'
    });
    whereCondition = _.or([
      { user_name: keywordPattern },
      { user_id_card: keywordPattern },
      { drone_sn: keywordPattern },
      { flight_address: keywordPattern }
    ]);
  }
  
  if (roleType === 2 && townIds && townIds.length > 0) {
    const townNames = townIds.map(id => {
      return Object.keys(TOWN_NAME_ID_MAP).find(name => TOWN_NAME_ID_MAP[name] === id) || '';
    }).filter(n => n);
    const townFilter = _.or([
      { user_town_id: _.in(townIds) },
      { user_town: _.in(townNames) }
    ]);
    // 与已有条件合并（status/keyword 条件已在 whereCondition 中）
    whereCondition = _.and([whereCondition, townFilter]);
  }
  
  const countResult = await db.collection('flight_report')
    .where(whereCondition)
    .count();
  
  const dataResult = await db.collection('flight_report')
    .where(whereCondition)
    .orderBy('create_time', 'desc')
    .skip((page - 1) * pageSize)
    .limit(pageSize)
    .get();
  
  return {
    code: 0,
    data: {
      list: dataResult.data,
      total: countResult.total,
      page: page,
      pageSize: pageSize
    }
  };
}

// 获取审批历史
async function getApprovalHistory(data) {
  const { adminId, roleType, townIds, page = 1, pageSize = 20 } = data;
  
  let whereCondition = {};
  
  if (roleType === 2 && townIds && townIds.length > 0) {
    // 同时兼容 town_id（数字）和 town_name（字符串），避免历史空值导致漏查
    const townNames = townIds.map(id =>
      Object.keys(TOWN_NAME_ID_MAP).find(name => TOWN_NAME_ID_MAP[name] === id) || ''
    ).filter(n => n);
    whereCondition = _.or([
      { town_id: _.in(townIds) },
      { town_name: _.in(townNames) }
    ]);
  }
  
  const countResult = await db.collection('approval_log')
    .where(whereCondition)
    .count();
  
  const logResult = await db.collection('approval_log')
    .where(whereCondition)
    .orderBy('create_time', 'desc')
    .skip((page - 1) * pageSize)
    .limit(pageSize)
    .get();
  
  // 批量获取关联数据
  const droneIds = [];
  const flightIds = [];
  
  logResult.data.forEach(log => {
    if (log.approve_type === 'drone') {
      droneIds.push(log.record_id);
    } else if (log.approve_type === 'flight') {
      flightIds.push(log.record_id);
    }
  });
  
  let droneMap = {};
  if (droneIds.length > 0) {
    const droneResult = await db.collection('drone_realname_registry')
      .where({ _id: _.in(droneIds) })
      .get();
    droneResult.data.forEach(d => {
      droneMap[d._id] = d;
    });
  }
  
  let flightMap = {};
  if (flightIds.length > 0) {
    const flightResult = await db.collection('flight_report')
      .where({ _id: _.in(flightIds) })
      .get();
    flightResult.data.forEach(f => {
      flightMap[f._id] = f;
    });
  }
  
  const dataList = logResult.data.map(log => {
    if (log.approve_type === 'drone') {
      const drone = droneMap[log.record_id] || {};
      return {
        ...log,
        user_name: drone.name,
        user_phone: drone.phone,
        drone_type: drone.drone_type,
        user_town: drone.town
      };
    } else {
      const flight = flightMap[log.record_id] || {};
      return {
        ...log,
        user_name: flight.user_name,
        user_phone: flight.user_phone,
        drone_type: flight.drone_type,
        user_town: flight.user_town
      };
    }
  });
  
  return {
    code: 0,
    data: {
      list: dataList,
      total: countResult.total,
      page: page,
      pageSize: pageSize
    }
  };
}

// 获取统计数据
async function getStatistics(data) {
  const { roleType, townIds } = data;
  
  let droneCondition = {};
  let flightCondition = {};
  
  if (roleType === 2 && townIds && townIds.length > 0) {
    droneCondition.town_id = _.in(townIds);
    flightCondition.user_town_id = _.in(townIds);
  }
  
  const droneResult = await db.collection('drone_realname_registry')
    .where(droneCondition)
    .get();
  
  const droneStats = {
    total: droneResult.data.length,
    pending: droneResult.data.filter(d => d.approval_status === 0).length,
    approved: droneResult.data.filter(d => d.approval_status === 1).length,
    rejected: droneResult.data.filter(d => d.approval_status === 2).length
  };
  
  const flightResult = await db.collection('flight_report')
    .where(flightCondition)
    .get();
  
  const flightStats = {
    total: flightResult.data.length,
    pending: flightResult.data.filter(f => f.report_status === 0).length,
    approved: flightResult.data.filter(f => f.report_status === 1).length,
    rejected: flightResult.data.filter(f => f.report_status === 2).length
  };
  
  return {
    code: 0,
    data: {
      drone: droneStats,
      flight: flightStats
    }
  };
}

// ==================== 超级管理员接口 ====================

// 获取所有管理员列表
async function getAdminList(data) {
  const { page = 1, pageSize = 20, keyword } = data;
  
  let whereCondition = {};
  if (keyword) {
    const keywordPattern = db.RegExp({
      regexp: keyword,
      options: 'i'
    });
    whereCondition = _.or([
      { username: keywordPattern },
      { real_name: keywordPattern }
    ]);
  }
  
  const countResult = await db.collection('admin_user')
    .where(whereCondition)
    .count();
  
  const adminResult = await db.collection('admin_user')
    .where(whereCondition)
    .orderBy('create_time', 'desc')
    .skip((page - 1) * pageSize)
    .limit(pageSize)
    .get();
  
  const adminIds = adminResult.data.map(a => a.id);
  let townMap = {};

  if (adminIds.length > 0) {
    const relationResult = await db.collection('admin_town_relation')
      .where({ admin_id: _.in(adminIds) })
      .get();

    relationResult.data.forEach(r => {
      if (!townMap[r.admin_id]) townMap[r.admin_id] = [];
      townMap[r.admin_id].push(r.town_id);
    });
  }

  const dataList = adminResult.data.map(admin => ({
    ...admin,
    managedTowns: townMap[admin.id] ? townMap[admin.id].join(',') : ''
  }));
  
  return {
    code: 0,
    data: {
      list: dataList,
      total: countResult.total,
      page: page,
      pageSize: pageSize
    }
  };
}

// 添加管理员
async function addAdmin(data) {
  const { username, password, realName, phone, roleType, townIds } = data;
  
  if (!username || !password || !realName || !roleType) {
    return { code: -1, msg: '缺少必要参数' };
  }
  
  const passwordMd5 = md5(password);
  
  const existingResult = await db.collection('admin_user')
    .where({ username: username })
    .get();
  
  if (existingResult.data.length > 0) {
    return { code: -1, msg: '用户名已存在' };
  }
  
  const adminId = Date.now();
  
  await db.collection('admin_user').add({
    data: {
      id: adminId,
      username: username,
      password: passwordMd5,
      real_name: realName,
      phone: phone || null,
      role_type: roleType,
      status: 1,
      create_time: db.serverDate()
    }
  });
  
  if (roleType === 2 && townIds && townIds.length > 0) {
    const relations = townIds.map(townId => ({
      admin_id: adminId,
      town_id: townId
    }));
    await db.collection('admin_town_relation').add({ data: relations });
  }
  
  return { code: 0, msg: '添加成功' };
}

// 编辑管理员
async function updateAdmin(data) {
  const { id, adminId, realName, phone, status, townIds, roleType, username, password } = data;

  const admin_id = id || adminId;

  if (!admin_id) {
    return { code: -1, msg: '缺少管理员ID' };
  }

  console.log('更新管理员，admin_id:', admin_id, '类型:', typeof admin_id);

  const updateData = {
    real_name: realName,
    phone: phone || null
  };

  // 如果提供了 status 则更新
  if (status !== undefined) {
    updateData.status = status;
  }

  // 如果提供了 roleType 则更新
  if (roleType !== undefined) {
    updateData.role_type = roleType;
  }

  // 如果提供了 username 则更新
  if (username !== undefined) {
    // 检查用户名是否已存在
    const existingResult = await db.collection('admin_user')
      .where({
        username: username,
        id: _.neq(admin_id)  // 排除当前管理员自己
      })
      .get();

    if (existingResult.data.length > 0) {
      return { code: -1, msg: '用户名已存在' };
    }

    updateData.username = username;
  }

  // 如果提供了密码，则更新密码（MD5加密）
  if (password && password.trim()) {
    const crypto = require('crypto');
    updateData.password = crypto.createHash('md5').update(password.trim()).digest('hex');
  }

  // 尝试更新管理员信息，先按原始类型查询
  let result = await db.collection('admin_user')
    .where({ id: admin_id })
    .update({
      data: updateData
    });

  // 如果没有更新，尝试转换ID类型
  if (result.stats.updated === 0) {
    const numericId = Number(admin_id);
    console.log('尝试使用数字ID更新:', numericId);

    result = await db.collection('admin_user')
      .where({ id: numericId })
      .update({
        data: updateData
      });
  }

  // 如果还是没有更新，说明未找到管理员
  if (result.stats.updated === 0) {
    console.log('未找到管理员，admin_id:', admin_id);
    return { code: -1, msg: '未找到该管理员' };
  }

  if (townIds) {
    // 同样处理admin_town_relation的查询
    let relationResult = await db.collection('admin_town_relation')
      .where({ admin_id: admin_id })
      .remove();

    if (relationResult.stats.removed === 0) {
      const numericId = Number(admin_id);
      await db.collection('admin_town_relation')
        .where({ admin_id: numericId })
        .remove();
    }

    if (townIds.length > 0) {
      const relations = townIds.map(townId => ({
        admin_id: admin_id,
        town_id: townId
      }));
      await db.collection('admin_town_relation').add({ data: relations });
    }
  }

  return { code: 0, msg: '更新成功' };
}

// 删除管理员
async function deleteAdmin(data) {
  const { id } = data;

  if (!id) {
    return { code: -1, msg: '缺少管理员ID' };
  }

  console.log('删除管理员，id:', id, '类型:', typeof id);

  // 先删除管理员的乡镇关联
  let relationResult = await db.collection('admin_town_relation')
    .where({ admin_id: id })
    .remove();

  // 如果没有删除，尝试转换ID类型
  if (relationResult.stats.removed === 0) {
    const numericId = Number(id);
    console.log('尝试使用数字ID删除关联:', numericId);

    await db.collection('admin_town_relation')
      .where({ admin_id: numericId })
      .remove();
  }

  // 再删除管理员记录
  let result = await db.collection('admin_user')
    .where({ id: id })
    .remove();

  // 如果没有删除，尝试转换ID类型
  if (result.stats.removed === 0) {
    const numericId = Number(id);
    console.log('尝试使用数字ID删除:', numericId);

    result = await db.collection('admin_user')
      .where({ id: numericId })
      .remove();
  }

  return { code: 0, msg: '删除成功' };
}

// 重置管理员密码
async function resetAdminPassword(data) {
  const { id, adminId, newPassword } = data;

  const admin_id = id || adminId;

  if (!admin_id || !newPassword) {
    return { code: -1, msg: '缺少必要参数' };
  }

  console.log('重置密码，admin_id:', admin_id, '类型:', typeof admin_id);

  const passwordMd5 = md5(newPassword);

  // 尝试两种ID类型查询
  let result;

  // 先尝试使用传入的ID
  result = await db.collection('admin_user')
    .where({ id: admin_id })
    .update({
      data: { password: passwordMd5 }
    });

  // 如果没有更新，尝试转换ID类型
  if (result.stats.updated === 0) {
    const numericId = Number(admin_id);
    console.log('尝试使用数字ID:', numericId);

    result = await db.collection('admin_user')
      .where({ id: numericId })
      .update({
        data: { password: passwordMd5 }
      });
  }

  if (result.stats.updated === 0) {
    console.log('未找到管理员，admin_id:', admin_id);
    return { code: -1, msg: '未找到该管理员' };
  }

  return { code: 0, msg: '密码重置成功' };
}

// 初始化派出所管理员（用于超级管理员一键初始化）
async function initPoliceAdmins(data) {
  const { policeStationKey, phone, realName, password } = data;
  
  if (!policeStationKey || !phone || !realName) {
    return { code: -1, msg: '缺少必要参数' };
  }
  
  if (!CONFIG.POLICE_STATIONS[policeStationKey]) {
    return { code: -1, msg: '派出所配置不存在' };
  }
  
  // 验证手机号格式
  if (!/^1[3-9]\d{9}$/.test(phone)) {
    return { code: -1, msg: '手机号格式不正确' };
  }
  
  const stationConfig = CONFIG.POLICE_STATIONS[policeStationKey];
  
  // 获取乡镇ID列表
  const townIds = [];
  const townNames = stationConfig.towns;
  
  for (const townName of townNames) {
    const townId = await getTownId(townName);
    if (townId) {
      townIds.push(townId);
    }
  }
  
  if (townIds.length === 0) {
    return { code: -1, msg: '未找到对应的乡镇信息' };
  }
  
  // 检查手机号是否已存在
  const existingResult = await db.collection('admin_user')
    .where({ phone: phone })
    .get();
  
  if (existingResult.data.length > 0) {
    return { code: -1, msg: '该手机号已存在' };
  }
  
  // 使用手机号作为用户名
  const username = phone;
  const passwordMd5 = md5(password || '123456');
  const adminId = Date.now();
  
  // 创建管理员
  await db.collection('admin_user').add({
    data: {
      id: adminId,
      username: username,
      password: passwordMd5,
      real_name: realName,
      phone: phone,
      role_type: 2, // 普通管理员
      police_station: stationConfig.name,
      status: 1,
      create_time: db.serverDate()
    }
  });
  
  // 创建管理员-乡镇关联
  const relations = townIds.map(townId => ({
    admin_id: adminId,
    town_id: townId
  }));
  await db.collection('admin_town_relation').add({ data: relations });
  
  return {
    code: 0,
    msg: `创建${stationConfig.name}管理员成功`,
    data: {
      adminId: adminId,
      phone: phone,
      password: password || '123456',
      managedTowns: townIds,
      managedTownNames: townNames
    }
  };
}

// 获取派出所配置信息
async function getPoliceStationConfig(data) {
  return {
    code: 0,
    data: CONFIG.POLICE_STATIONS
  };
}

// ==================== 用户登录接口 ====================

// 手机号快速登录
async function userLogin(data, wxContext) {
  const { phone, code } = data;
  
  if (!phone) {
    return { code: -1, msg: '手机号不能为空' };
  }
  
  if (!code) {
    return { code: -1, msg: '请输入验证码' };
  }
  
  // 验证验证码
  const now = new Date();
  const codeResult = await db.collection('sms_codes')
    .where({
      phone: phone,
      code: code
    })
    .orderBy('create_time', 'desc')
    .limit(1)
    .get();
  
  if (codeResult.data.length === 0) {
    return { code: -1, msg: '请先获取验证码' };
  }

  const storedCode = codeResult.data[0];

  const createTime = new Date(storedCode.create_time);
  const expireTime = storedCode.expire_time ? new Date(storedCode.expire_time) : new Date(createTime.getTime() + 3 * 60 * 1000);

  if (now > expireTime) {
    return { code: -1, msg: '验证码已过期，请重新获取' };
  }

  // 检查是否为管理员
  const adminResult = await db.collection('admin_user')
    .where({
      phone: phone,
      status: 1
    })
    .get();
  
  if (adminResult.data.length > 0) {
    const adminInfo = adminResult.data[0];
    
    await db.collection('admin_user').doc(adminInfo._id).update({
      data: { last_login_time: db.serverDate() }
    });
    
    let managedTowns = [];
    if (adminInfo.role_type === 2) {
      const relationResult = await db.collection('admin_town_relation')
        .where({ admin_id: adminInfo.id })
        .get();
      if (relationResult.data.length > 0) {
        managedTowns = relationResult.data.map(r => r.town_id);
      }
    }
    
    return {
      code: 0,
      msg: '登录成功',
      data: {
        isAdmin: true,
        adminId: adminInfo.id,
        username: adminInfo.username,
        realName: adminInfo.real_name,
        phone: adminInfo.phone,
        roleType: adminInfo.role_type,
        managedTowns: managedTowns,
        openid: wxContext.OPENID,
        isNewUser: false
      }
    };
  }
  
  // 普通用户登录
  const userResult = await db.collection('user')
    .where({ phone: phone })
    .get();
  
  if (userResult.data.length === 0) {
    const userId = Date.now();
    const nickname = '用户' + phone.substr(-4);
    const openid = wxContext.OPENID;

    await db.collection('user').add({
      data: {
        id: userId,
        phone: phone,
        nickname: nickname,
        openid: openid,
        last_login_time: db.serverDate(),
        create_time: db.serverDate()
      }
    });

    return {
      code: 0,
      msg: '登录成功',
      data: {
        isAdmin: false,
        userId: userId,
        phone: phone,
        nickname: nickname,
        openid: openid,
        isNewUser: true
      }
    };
  } else {
    const user = userResult.data[0];

    // 如果用户没有openid,更新openid
    if (!user.openid && wxContext.OPENID) {
      await db.collection('user').doc(user._id).update({
        data: {
          openid: wxContext.OPENID,
          last_login_time: db.serverDate()
        }
      });
    } else {
      await db.collection('user').doc(user._id).update({
        data: { last_login_time: db.serverDate() }
      });
    }

    return {
      code: 0,
      msg: '登录成功',
      data: {
        isAdmin: false,
        userId: user.id,
        phone: user.phone,
        nickname: user.nickname || '用户' + phone.substr(-4),
        avatar: user.avatar,
        openid: user.openid || wxContext.OPENID,
        isNewUser: false
      }
    };
  }
}

// 获取用户信息
async function getUserInfo(data) {
  const { userId } = data;
  
  if (!userId) {
    return { code: -1, msg: '用户ID不能为空' };
  }
  
  const result = await db.collection('user')
    .where({ id: userId })
    .get();
  
  if (result.data.length === 0) {
    return { code: -1, msg: '用户不存在' };
  }
  
  return {
    code: 0,
    data: result.data[0]
  };
}

// ==================== 禁飞区域管理 ====================

// 添加禁飞区域
async function addNoFlyZone(data) {
  const { adminId, name, latitude, longitude, radius } = data;

  if (!name || !latitude || !longitude || !radius) {
    return { code: -1, msg: '禁飞区域信息不完整' };
  }

  const result = await db.collection('no_fly_zone').add({
    data: {
      name,
      latitude: Number(latitude),
      longitude: Number(longitude),
      radius: Number(radius), // 半径（米）
      create_time: db.serverDate()
    }
  });

  return { code: 0, msg: '添加成功', data: { id: result._id } };
}

// 获取禁飞区域列表
async function getNoFlyZones(data) {
  const result = await db.collection('no_fly_zone')
    .orderBy('create_time', 'desc')
    .get();

  return { code: 0, data: result.data };
}

// 删除禁飞区域
async function deleteNoFlyZone(data) {
  const { id } = data;

  if (!id) {
    return { code: -1, msg: 'ID不能为空' };
  }

  const result = await db.collection('no_fly_zone').doc(id).remove();

  if (result.stats.removed === 0) {
    return { code: -1, msg: '删除失败' };
  }

  return { code: 0, msg: '删除成功' };
}

// 检查点是否在禁飞区域内
async function checkNoFlyZone(data) {
  const { latitude, longitude } = data;

  if (!latitude || !longitude) {
    return { code: -1, msg: '坐标不能为空' };
  }

  const lat = Number(latitude);
  const lng = Number(longitude);

  // 获取所有禁飞区域
  const result = await db.collection('no_fly_zone').get();

  for (const zone of result.data) {
    // 使用Haversine公式计算两点间距离
    const distance = calculateDistance(
      lat, lng,
      zone.latitude, zone.longitude
    );

    if (distance <= zone.radius) {
      return { code: 0, inNoFlyZone: true, zoneName: zone.name };
    }
  }

  return { code: 0, inNoFlyZone: false };
}

// 计算两点间距离（Haversine公式，单位：米）
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371000; // 地球半径（米）
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;

  return distance;
}

// 根据乡镇名称获取乡镇ID
async function getTownId(townName) {
  try {
    console.log('=== getTownId 查询 ===');
    console.log('townName:', townName);

    const result = await db.collection('town').where({ town_name: townName }).get();

    console.log('查询结果:', result.data);

    if (result.data.length > 0) {
      console.log('找到乡镇ID:', result.data[0].id);
      return result.data[0].id;
    }

    console.log('未找到对应的乡镇');
    return null;
  } catch (err) {
    console.error('获取乡镇ID失败：', err);
    return null;
  }
}

// 修正管理员-乡镇关联数据（按派出所管辖要求重置）
async function fixAdminTownRelations(data) {
  // 正确的派出所管辖关系
  const correctRelations = [
    // 城北派出所：浮云街道(1)、凤凰山街道(4)、安溪畲族乡(5)、雾溪畲族乡(6)、赤石乡(10)
    { admin_id: 10001, town_id: 1 },
    { admin_id: 10001, town_id: 4 },
    { admin_id: 10001, town_id: 5 },
    { admin_id: 10001, town_id: 6 },
    { admin_id: 10001, town_id: 10 },
    // 城南派出所：元和街道(2)、白龙山街道(3)
    { admin_id: 10002, town_id: 2 },
    { admin_id: 10002, town_id: 3 },
    // 梅源派出所：崇头镇(9)
    { admin_id: 10003, town_id: 9 },
    // 石塘派出所：石塘镇(8)
    { admin_id: 10004, town_id: 8 },
    // 紧水滩派出所：紧水滩镇(7)
    { admin_id: 10005, town_id: 7 }
  ];

  // 清空原有关联
  const existing = await db.collection('admin_town_relation').get();
  for (const record of existing.data) {
    await db.collection('admin_town_relation').doc(record._id).remove();
  }

  // 重新写入正确关联
  for (const relation of correctRelations) {
    await db.collection('admin_town_relation').add({ data: relation });
  }

  return {
    code: 0,
    msg: `关联数据已修正，共写入 ${correctRelations.length} 条记录`,
    data: correctRelations
  };
}

// 修复历史飞行报备数据中 user_town_id 为 null 的记录
async function fixFlightReportTownId(data) {
  // 查出所有 user_town_id 为空或不存在的记录
  const result = await db.collection('flight_report').get();
  let fixed = 0;
  let skipped = 0;

  for (const record of result.data) {
    // 已有正确 town_id 则跳过
    if (record.user_town_id && TOWN_NAME_ID_MAP[record.user_town]) {
      if (record.user_town_id === TOWN_NAME_ID_MAP[record.user_town]) {
        skipped++;
        continue;
      }
    }
    // 根据 user_town 名称查映射表
    const townId = record.user_town ? (TOWN_NAME_ID_MAP[record.user_town] || null) : null;
    if (townId && record.user_town_id !== townId) {
      await db.collection('flight_report').doc(record._id).update({
        data: { user_town_id: townId }
      });
      fixed++;
    } else {
      skipped++;
    }
  }

  return {
    code: 0,
    msg: `飞行报备 town_id 修复完成：修复 ${fixed} 条，跳过 ${skipped} 条`,
    data: { fixed, skipped, total: result.data.length }
  };
}

// 修复历史审批日志中 town_id 为空的记录
async function fixApprovalLogTownId(data) {
  const result = await db.collection('approval_log').get();
  let fixed = 0;
  let skipped = 0;

  for (const log of result.data) {
    // 已有有效 town_id 则跳过
    if (log.town_id) {
      skipped++;
      continue;
    }

    let townId = null;
    let townName = log.town_name || null;

    // 先用 town_name 查映射
    if (townName) {
      townId = TOWN_NAME_ID_MAP[townName] || null;
    }

    // 没有 town_name 则去原始记录里查
    if (!townId && log.record_id) {
      try {
        const collection = log.approve_type === 'flight' ? 'flight_report' : 'drone_realname_registry';
        const rec = await db.collection(collection).doc(log.record_id).get();
        const tn = log.approve_type === 'flight' ? rec.data.user_town : rec.data.town;
        if (tn) {
          townName = tn;
          townId = TOWN_NAME_ID_MAP[tn] || null;
        }
      } catch (e) {
        // 记录已删除则跳过
      }
    }

    if (townId) {
      await db.collection('approval_log').doc(log._id).update({
        data: { town_id: townId, town_name: townName }
      });
      fixed++;
    } else {
      skipped++;
    }
  }

  return {
    code: 0,
    msg: `审批日志 town_id 修复完成：修复 ${fixed} 条，跳过 ${skipped} 条`,
    data: { fixed, skipped, total: result.data.length }
  };
}

// 修复因 townList 重复数据导致 town_id 为 14/15 的登记记录
// 14 -> 雾溪畲族乡(6)，15 -> 安溪畲族乡(5)
async function fixDroneTownIdDuplicate(data) {
  const mapping = { 14: 6, 15: 5 };
  let fixed = 0;
  for (const [wrongId, correctId] of Object.entries(mapping)) {
    const result = await db.collection('drone_realname_registry')
      .where({ town_id: parseInt(wrongId) })
      .get();
    for (const item of result.data) {
      await db.collection('drone_realname_registry').doc(item._id).update({
        data: { town_id: correctId }
      });
      fixed++;
    }
  }
  return {
    code: 0,
    msg: `登记记录 town_id 修复完成：修复 ${fixed} 条`,
    data: { fixed }
  };
}

