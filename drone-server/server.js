// 1. 引入所有依赖
const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const https = require('https');
const app = express();

// ==================== 配置区域 ====================
const CONFIG = {
  // 微信云托管会自动设置 PORT 环境变量
  SERVER_PORT: process.env.PORT || 3000,
  SMS_TEMPLATE_ID: process.env.SMS_TEMPLATE_ID || 'zEMdom2gDXjpgabP',

  // 数据库配置（从环境变量读取）
  DB_HOST: process.env.DB_HOST || 'localhost',
  DB_USER: process.env.DB_USER || 'root',
  DB_PASSWORD: process.env.DB_PASSWORD || '123456',
  DB_DATABASE: process.env.DB_DATABASE || 'yunhe_drone_registry',
};
// ============================================

// 2. 跨域 + JSON解析配置
app.use(cors({
  origin: '*', // 允许所有来源，生产环境建议限制
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 3. 图片存储配置
// 微信云托管需要使用云存储，暂时使用临时目录
const SAVE_DIR = '/tmp/uploads/';
if (!fs.existsSync(SAVE_DIR)) {
  fs.mkdirSync(SAVE_DIR, { recursive: true });
  console.log(`✅ 图片保存文件夹已创建：${SAVE_DIR}`);
}

// 静态文件服务 - 提供图片访问
app.use('/uploads', express.static(SAVE_DIR));

// 4.1 验证码存储（生产环境建议使用Redis）
const smsCodes = new Map();
const SMS_API_URL = `https://push.spug.cc/send/${CONFIG.SMS_TEMPLATE_ID}`;

// 4. 数据库连接（使用连接池）
const db = mysql.createPool({
  host: CONFIG.DB_HOST,
  user: CONFIG.DB_USER,
  password: CONFIG.DB_PASSWORD,
  database: CONFIG.DB_DATABASE,
  connectionLimit: 10,
  waitForConnections: true,
  queueLimit: 0,
  connectTimeout: 10000
});

// 添加一个查询包装函数，自动管理连接的获取和释放
const poolQuery = (sql, params) => {
  return new Promise((resolve, reject) => {
    db.getConnection((err, connection) => {
      if (err) {
        return reject(err);
      }
      connection.query(sql, params, (err, results) => {
        connection.release();
        if (err) {
          return reject(err);
        }
        resolve(results);
      });
    });
  });
};

console.log('✅ MySQL连接池初始化成功（库：yunhe_drone_registry）');

// 5. 工具函数 - 保存图片
function saveLocalImg(tmpUrl) {
  try {
    if (!tmpUrl) return '';
    const fileName = path.basename(tmpUrl);
    const savePath = path.join(SAVE_DIR, fileName);
    fs.copyFileSync(tmpUrl, savePath);
    return savePath;
  } catch (e) {
    console.log(`❌ 图片保存失败：${e.message}`);
    return tmpUrl;
  }
}

// 6. 工具函数 - 获取乡镇ID
function getTownId(townName, callback) {
  db.query(
    'SELECT id FROM town_list WHERE town_name = ?',
    [townName],
    (err, results) => {
      if (err) return callback(err, null);
      callback(null, results.length > 0 ? results[0].id : null);
    }
  );
}

// ==================== 用户端接口 ====================

// 发送短信验证码
app.post('/api/sendSms', async (req, res) => {
  try {
    const { phone } = req.body;

    if (!phone) {
      return res.json({ code: -1, msg: '请输入手机号' });
    }

    if (!/^1[3-9]\d{9}$/.test(phone)) {
      return res.json({ code: -1, msg: '手机号格式不正确' });
    }

    // 生成6位随机验证码
    const code = Math.floor(100000 + Math.random() * 900000).toString();

    console.log(`📱 准备发送验证码：${phone} - ${code}`);

    // 发送短信（模板：您的验证码是${code}，${number}分钟内有效，如非本人操作请忽略）
    const data = {
      code: code,
      number: 5,  // 验证码有效期：5分钟
      targets: phone
    };

    console.log(`📤 请求参数：${JSON.stringify(data)}`);

    const response = await new Promise((resolve, reject) => {
      const req = https.request(SMS_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        }
      }, (res) => {
        let body = '';
        res.on('data', (chunk) => body += chunk);
        res.on('end', () => {
          console.log(`📥 短信服务响应：${body}`);
          try {
            resolve(JSON.parse(body));
          } catch (e) {
            resolve({ code: -1, msg: '解析响应失败: ' + body });
          }
        });
      });

      req.on('error', (err) => {
        console.log(`❌ HTTPS请求错误：${err.message}`);
        reject(err);
      });
      req.write(JSON.stringify(data));
      req.end();
    });

    // 无论短信是否发送成功，都存储验证码（方便测试）
    smsCodes.set(phone, {
      code: code,
      createTime: Date.now()
    });

    console.log(`✅ 验证码已存储：${phone} - ${code}`);

    // 判断短信是否发送成功（通过 msg 包含"成功"来判断）
    const isSuccess = response.msg && response.msg.includes('成功');

    if (isSuccess) {
      console.log(`✅ 短信发送成功: ${response.msg}`);
      res.json({ code: 0, msg: '验证码发送成功' });
    } else if (response.code === 204) {
      // 短信未匹配到触发条件，但验证码已生成，提示用户使用控制台的验证码
      console.log(`⚠️ 短信未触发，但验证码已生成（测试模式）`);
      console.log(`╔═══════════════════════════════════════╗`);
      console.log(`║   【验证码】 ${code}                    ║`);
      console.log(`║   手机号: ${phone}                      ║`);
      console.log(`╚═══════════════════════════════════════╝`);
      res.json({ code: 0, msg: '验证码已生成（请查看服务器控制台）' });
    } else {
      console.log(`❌ 短信发送失败：${JSON.stringify(response)}`);
      res.json({ code: -1, msg: '验证码发送失败: ' + (response.msg || '未知错误') });
    }
  } catch (err) {
    console.log(`❌ 发送验证码异常：${err.message}`);
    console.log(err.stack);
    res.json({ code: -1, msg: '发送失败：' + err.message });
  }
});

// 图片上传接口（Base64方式）
app.post('/api/uploadBase64', (req, res) => {
  try {
    const { base64, filename } = req.body;

    if (!base64 || !filename) {
      return res.json({ code: -1, msg: '参数不完整' });
    }

    // 移除Base64数据前缀（如果有）
    const base64Data = base64.replace(/^data:image\/\w+;base64,/, '');

    // 保存图片
    const savePath = path.join(SAVE_DIR, filename);
    fs.writeFileSync(savePath, base64Data, 'base64');

    // 返回访问URL
    const accessUrl = '/uploads/' + filename;
    console.log(`✅ 图片保存成功：${savePath}`);
    console.log(`✅ 访问URL：${accessUrl}`);
    res.json({ code: 0, path: accessUrl });
  } catch (err) {
    console.log(`❌ 图片保存失败：${err.message}`);
    res.json({ code: -1, msg: '图片保存失败：' + err.message });
  }
});

// 提交无人机登记（升级版）
app.post('/api/submitDrone', (req, res) => {
  const {
    user_id, owner_type, name, id_card, contact_name, contact_id_card,
    town, phone, uom_id, uom_status, drone_brand, drone_model,
    platform_type, weight_category, sn, flight_controller_sn,
    insurance_status, use_purpose, purpose_category, address,
    id_card_front_url, id_card_back_url, drone_img_url, drone_sn_img_url, uom_screenshot_url
  } = req.body;

  // 基础校验
  if (!owner_type || !name || !town || !phone || !sn || !use_purpose || !address || !id_card_front_url || !id_card_back_url) {
    return res.json({ code: -1, msg: '所有必填项均需填写完整' });
  }

  // 根据所属类别校验
  const isPersonal = owner_type === '个人所有';
  if (isPersonal) {
    if (!id_card || id_card.length !== 18) {
      return res.json({ code: -1, msg: '个人用户必须填写身份证号' });
    }
  } else {
    if (!contact_name || !contact_id_card || contact_id_card.length !== 18) {
      return res.json({ code: -1, msg: '单位用户必须填写负责人姓名和身份证号' });
    }
  }

  // 获取乡镇ID
  getTownId(town, (err, townId) => {
    console.log('getTownId回调 - town:', town, 'townId:', townId, 'err:', err);
    if (err) {
      return res.json({ code: -1, msg: '获取乡镇信息失败' });
    }
    if (!townId) {
      console.log('❌ townId为空，town:', town);
      return res.json({ code: -1, msg: '乡镇信息无效，请重新选择' });
    }

    const sql = `
      INSERT INTO drone_realname_registry (
        user_id, owner_type, name, id_card, contact_name, contact_id_card,
        town_id, town, phone, uom_id, uom_status,
        drone_brand, drone_model, platform_type, weight_category, sn, flight_controller_sn,
        insurance_status, use_purpose, purpose_category, address,
        id_card_front_url, id_card_back_url, drone_img_url, drone_sn_img_url, uom_screenshot_url
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    `;

    db.query(sql, [
      user_id, owner_type, name, id_card, contact_name, contact_id_card,
      townId, town, phone, uom_id, uom_status,
      drone_brand, drone_model, platform_type, weight_category, sn, flight_controller_sn,
      insurance_status, use_purpose, purpose_category, address,
      id_card_front_url, id_card_back_url, drone_img_url, drone_sn_img_url, uom_screenshot_url
    ], (err, result) => {
      if (err) {
        console.log(`❌ 数据插入失败：${err.message}`);
        if (err.code === 'ER_DUP_ENTRY') {
          const errMsg = err.message.toLowerCase();
          if (errMsg.includes('sn')) {
            return res.json({ code: -1, msg: '该SN码已登记过，请勿重复提交' });
          }
        }
        return res.json({ code: -1, msg: '登记失败：' + err.message });
      }

      console.log(`✅ 登记成功！ID=${result.insertId}`);
      res.json({ code: 0, msg: '✅ 无人机实名登记成功，请等待审批' });
    });
  });
});

// 获取我的登记列表
app.get('/api/getMyReport', (req, res) => {
  const userId = req.query.user_id;
  const idCard = req.query.id_card;

  // 优先使用userId查询，兼容旧的idCard方式
  if (userId) {
    const sql = `
      SELECT dr.*, tl.town_name
      FROM drone_realname_registry dr
      LEFT JOIN town_list tl ON dr.town_id = tl.id
      WHERE dr.user_id = ?
      ORDER BY dr.create_time DESC
    `;

    db.query(sql, [userId], (err, results) => {
      if (err) {
        return res.json({ code: -1, msg: '查询失败：' + err.message });
      }

      // 转换图片路径
      const convertToUrl = (path) => {
        if (!path) return '';
        if (path.startsWith('http://') || path.startsWith('https://')) {
          return path;
        }
        const filename = path.split(/[/\\]/).pop();
        return `http://192.168.1.115:3000/uploads/${filename}`;
      };

      results.forEach(item => {
        item.id_card_front_url = convertToUrl(item.id_card_front_url);
        item.id_card_back_url = convertToUrl(item.id_card_back_url);
        item.drone_img_url = convertToUrl(item.drone_img_url);
        item.drone_sn_img_url = convertToUrl(item.drone_sn_img_url);
      });

      res.json({ code: 0, data: results });
    });
  } else if (idCard) {
    const sql = `
      SELECT dr.*, tl.town_name
      FROM drone_realname_registry dr
      LEFT JOIN town_list tl ON dr.town_id = tl.id
      WHERE dr.id_card = ?
      ORDER BY dr.create_time DESC
    `;

    db.query(sql, [idCard], (err, results) => {
      if (err) {
        return res.json({ code: -1, msg: '查询失败：' + err.message });
      }

      // 转换图片路径
      const convertToUrl = (path) => {
        if (!path) return '';
        if (path.startsWith('http://') || path.startsWith('https://')) {
          return path;
        }
        const filename = path.split(/[/\\]/).pop();
        return `http://192.168.1.115:3000/uploads/${filename}`;
      };

      results.forEach(item => {
        item.id_card_front_url = convertToUrl(item.id_card_front_url);
        item.id_card_back_url = convertToUrl(item.id_card_back_url);
        item.drone_img_url = convertToUrl(item.drone_img_url);
        item.drone_sn_img_url = convertToUrl(item.drone_sn_img_url);
      });

      res.json({ code: 0, data: results });
    });
  } else {
    return res.json({ code: -1, msg: '请传入用户ID或身份证号' });
  }
});

// 获取我的无人机登记列表
app.get('/api/getMyDrones', (req, res) => {
  const userId = req.query.user_id;

  if (!userId) {
    return res.json({ code: -1, msg: '请传入用户ID' });
  }

  const sql = `
    SELECT dr.*, tl.town_name
    FROM drone_realname_registry dr
    LEFT JOIN town_list tl ON dr.town_id = tl.id
    WHERE dr.user_id = ?
    ORDER BY dr.create_time DESC
  `;

  db.query(sql, [userId], (err, results) => {
    if (err) {
      return res.json({ code: -1, msg: '查询失败：' + err.message });
    }

    // 转换图片路径
    const convertToUrl = (path) => {
      if (!path) return '';
      if (path.startsWith('http://') || path.startsWith('https://')) {
        return path;
      }
      const filename = path.split(/[/\\]/).pop();
      return `http://192.168.1.115:3000/uploads/${filename}`;
    };

    results.forEach(item => {
      item.id_card_front_url = convertToUrl(item.id_card_front_url);
      item.id_card_back_url = convertToUrl(item.id_card_back_url);
      item.drone_img_url = convertToUrl(item.drone_img_url);
      item.drone_sn_img_url = convertToUrl(item.drone_sn_img_url);
      item.uom_screenshot_url = convertToUrl(item.uom_screenshot_url);
      item.create_time = item.create_time ? new Date(item.create_time).toLocaleString('zh-CN') : '';
    });

    res.json({ code: 0, data: results });
  });
});




// 获取登记详情
app.get('/api/getReportDetail', (req, res) => {
  const reportId = req.query.id;
  if (!reportId) {
    return res.json({ code: -1, msg: '请传入报备ID' });
  }

  const sql = `
    SELECT dr.*, tl.town_name
    FROM drone_realname_registry dr
    LEFT JOIN town_list tl ON dr.town_id = tl.id
    WHERE dr.id = ?
  `;

  db.query(sql, [reportId], (err, results) => {
    if (err) {
      return res.json({ code: -1, msg: '查询失败：' + err.message });
    }
    if (results.length === 0) {
      return res.json({ code: -1, msg: '未找到该记录' });
    }

    const data = results[0];

    // 转换图片路径为完整URL
    const convertToUrl = (path) => {
      if (!path) return '';
      if (path.startsWith('http://') || path.startsWith('https://')) {
        return path;
      }
      // 本地路径转换为URL
      const filename = path.split(/[/\\]/).pop();
      return `http://192.168.1.115:3000/uploads/${filename}`;
    };

    data.id_card_front_url = convertToUrl(data.id_card_front_url);
    data.id_card_back_url = convertToUrl(data.id_card_back_url);
    data.drone_img_url = convertToUrl(data.drone_img_url);
    data.drone_sn_img_url = convertToUrl(data.drone_sn_img_url);

    res.json({ code: 0, data: data });
  });
});

// ==================== 飞行报备接口 ====================

// 提交飞行报备（升级版，添加town_id和user_id）
app.post('/api/submitFlightReport', (req, res) => {
  const {
    user_id, user_name, user_id_card, user_phone, user_town,
    drone_id, drone_type, drone_sn,
    flight_address, flight_latitude, flight_longitude,
    flight_date, flight_start_time, flight_end_time,
    flight_height, flight_purpose, flight_remark
  } = req.body;

  if (!user_name || !user_id_card || !user_phone || !user_town ||
      !drone_id || !drone_type || !drone_sn ||
      !flight_address || !flight_date || !flight_start_time || !flight_end_time ||
      !flight_height || !flight_purpose) {
    return res.json({ code: -1, msg: '所有必填项不能为空' });
  }

  // 飞行报备不需要审批，直接保存
  // 获取乡镇ID
  getTownId(user_town, (townErr, townId) => {
    if (townErr) {
      return res.json({ code: -1, msg: '获取乡镇信息失败' });
    }

    const insertSql = 'INSERT INTO flight_report (user_id, user_name, user_id_card, user_phone, user_town_id, user_town, drone_id, drone_type, drone_sn, flight_address, flight_latitude, flight_longitude, flight_date, flight_start_time, flight_end_time, flight_height, flight_purpose, flight_remark, report_status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)';

    console.log('飞行报备数据：', {
      user_id: req.body.user_id,
      user_name, user_id_card, user_phone, townId, user_town,
      drone_id, drone_type, drone_sn,
      flight_address, flight_latitude, flight_longitude,
      flight_date, flight_start_time, flight_end_time,
      flight_height, flight_purpose, flight_remark
    });

    db.query(insertSql, [
      req.body.user_id || null, user_name, user_id_card, user_phone, townId, user_town,
      drone_id, drone_type, drone_sn,
      flight_address, flight_latitude || null, flight_longitude || null,
      flight_date, flight_start_time, flight_end_time,
      flight_height, flight_purpose, flight_remark || '',
      1  // report_status = 1 已通过
    ], (insertErr, result) => {
      if (insertErr) {
        console.log('飞行报备插入失败：', insertErr);
        console.log('错误SQL：', insertSql);
        console.log('错误详情：', insertErr.message);
        return res.json({ code: -1, msg: '报备失败：' + insertErr.message });
      }

      console.log(`✅ 飞行报备成功！ID=${result.insertId}`);
      res.json({ code: 0, msg: '飞行报备提交成功' });
    });
  });
});

// 获取我的飞行报备列表
app.get('/api/getMyFlightReports', (req, res) => {
  const userId = req.query.user_id;
  const idCard = req.query.id_card;
  const status = req.query.status;

  let whereSql = '';
  let params = [];

  // 优先使用userId查询
  if (userId) {
    whereSql = 'WHERE user_id = ?';
    params.push(userId);
  } else if (idCard) {
    whereSql = 'WHERE user_id_card = ?';
    params.push(idCard);
  } else {
    return res.json({ code: -1, msg: '请传入用户ID或身份证号' });
  }

  if (status !== undefined && status !== '') {
    whereSql += ' AND report_status = ?';
    params.push(status);
  }

  const sql = `
    SELECT fr.*, tl.town_name as user_town_name
    FROM flight_report fr
    LEFT JOIN town_list tl ON fr.user_town_id = tl.id
    ${whereSql}
    ORDER BY fr.create_time DESC
  `;

  db.query(sql, params, (err, results) => {
    if (err) {
      return res.json({ code: -1, msg: '查询失败：' + err.message });
    }
    res.json({ code: 0, data: results });
  });
});

// 管理员获取飞行报备列表（按乡镇筛选）
app.get('/api/getFlightReportsByAdmin', (req, res) => {
  const adminId = parseInt(req.query.adminId);
  const roleType = parseInt(req.query.roleType);
  const townIds = req.query.townIds ? JSON.parse(req.query.townIds) : [];
  const page = parseInt(req.query.page) || 1;
  const pageSize = parseInt(req.query.pageSize) || 20;
  const offset = (page - 1) * pageSize;

  let whereSql = 'WHERE 1=1';
  let params = [];

  // 如果是乡镇管理员，只显示自己管理的乡镇
  if (roleType === 2 && townIds.length > 0) {
    const placeholders = townIds.map(() => '?').join(',');
    whereSql += ` AND fr.user_town_id IN (${placeholders})`;
    params.push(...townIds);
  }

  const countSql = `SELECT COUNT(*) as total FROM flight_report fr ${whereSql}`;
  const dataSql = `
    SELECT fr.*, tl.town_name as user_town_name
    FROM flight_report fr
    LEFT JOIN town_list tl ON fr.user_town_id = tl.id
    ${whereSql}
    ORDER BY fr.create_time DESC
    LIMIT ? OFFSET ?
  `;

  db.query(countSql, params, (err, countResult) => {
    if (err) {
      return res.json({ code: -1, msg: '查询失败：' + err.message });
    }

    db.query(dataSql, [...params, pageSize, offset], (dataErr, dataResult) => {
      if (dataErr) {
        return res.json({ code: -1, msg: '查询失败：' + dataErr.message });
      }

      res.json({
        code: 0,
        data: {
          list: dataResult,
          total: countResult[0].total,
          page: page,
          pageSize: pageSize
        }
      });
    });
  });
});

// 获取飞行报备详情
app.get('/api/getFlightReportDetail', (req, res) => {
  const reportId = req.query.id;
  if (!reportId) {
    return res.json({ code: -1, msg: '请传入报备ID' });
  }

  const sql = `
    SELECT fr.*, tl.town_name as user_town_name
    FROM flight_report fr
    LEFT JOIN town_list tl ON fr.user_town_id = tl.id
    WHERE fr.id = ?
  `;

  db.query(sql, [reportId], (err, results) => {
    if (err) {
      return res.json({ code: -1, msg: '查询失败：' + err.message });
    }
    if (results.length === 0) {
      return res.json({ code: -1, msg: '未找到该报备记录' });
    }
    res.json({ code: 0, data: results[0] });
  });
});

// ==================== 管理员接口 ====================

// 管理员登录（升级版，支持乡镇管理员）
app.post('/api/adminLogin', (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.json({ code: -1, msg: '用户名和密码不能为空' });
  }

  const passwordMd5 = crypto.createHash('md5').update(password).digest('hex');

  const sql = `
    SELECT id, username, real_name, phone, role_type, status
    FROM admin_user
    WHERE username = ? AND password = ? AND status = 1
  `;

  db.query(sql, [username, passwordMd5], (err, results) => {
    if (err) {
      return res.json({ code: -1, msg: '登录失败：' + err.message });
    }
    if (results.length === 0) {
      return res.json({ code: -1, msg: '用户名或密码错误' });
    }

    const admin = results[0];

    // 更新最后登录时间
    const updateSql = 'UPDATE admin_user SET last_login_time = NOW() WHERE id = ?';
    db.query(updateSql, [admin.id]);

    // 获取管理员管理的乡镇列表
    let managedTowns = [];
    if (admin.role_type === 1) {
      // 超级管理员可以管理所有乡镇
      db.query('SELECT id, town_name FROM town_list WHERE status = 1', [], (townErr, townResults) => {
        if (!townErr) {
          managedTowns = townResults;
        }
        sendLoginResponse(admin, managedTowns);
      });
    } else {
      // 乡镇管理员只能管理分配的乡镇
      const townSql = `
        SELECT tl.id, tl.town_name
        FROM admin_town_relation atr
        JOIN town_list tl ON atr.town_id = tl.id
        WHERE atr.admin_id = ?
      `;
      db.query(townSql, [admin.id], (townErr, townResults) => {
        if (!townErr) {
          managedTowns = townResults;
        }
        sendLoginResponse(admin, managedTowns);
      });
    }

    function sendLoginResponse(admin, towns) {
      res.json({
        code: 0,
        msg: '登录成功',
        data: {
          adminId: admin.id,
          username: admin.username,
          realName: admin.real_name,
          phone: admin.phone,
          roleType: admin.role_type,
          managedTowns: towns
        }
      });
    }
  });
});

// 获取待审批的无人机登记列表（按乡镇筛选）
app.get('/api/getPendingDrones', (req, res) => {
  const adminId = parseInt(req.query.adminId);
  const roleType = parseInt(req.query.roleType);
  const townIds = req.query.townIds ? JSON.parse(req.query.townIds) : [];

  let sql = `
    SELECT dr.*, tl.town_name
    FROM drone_realname_registry dr
    LEFT JOIN town_list tl ON dr.town_id = tl.id
    WHERE dr.approval_status = 0
  `;
  let params = [];

  // 如果是乡镇管理员，只显示自己管理的乡镇
  if (roleType === 2 && townIds.length > 0) {
    const placeholders = townIds.map(() => '?').join(',');
    sql += ` AND dr.town_id IN (${placeholders})`;
    params.push(...townIds);
  }

  sql += ' ORDER BY dr.create_time DESC';

  db.query(sql, params, (err, results) => {
    if (err) {
      return res.json({ code: -1, msg: '查询失败：' + err.message });
    }
    res.json({ code: 0, data: results });
  });
});

// 获取所有无人机登记（分页，按乡镇筛选）
app.get('/api/getAllDrones', (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const pageSize = parseInt(req.query.pageSize) || 10;
  const status = req.query.status;
  const keyword = req.query.keyword;
  const adminId = parseInt(req.query.adminId);
  const roleType = parseInt(req.query.roleType);
  const townIds = req.query.townIds ? JSON.parse(req.query.townIds) : [];

  const offset = (page - 1) * pageSize;

  let whereSql = 'WHERE 1=1';
  let params = [];

  if (status !== undefined && status !== '') {
    whereSql += ' AND dr.approval_status = ?';
    params.push(status);
  }

  if (keyword) {
    whereSql += ' AND (dr.name LIKE ? OR dr.id_card LIKE ? OR dr.sn LIKE ? OR dr.drone_type LIKE ?)';
    const keywordParam = `%${keyword}%`;
    params.push(keywordParam, keywordParam, keywordParam, keywordParam);
  }

  // 如果是乡镇管理员，只显示自己管理的乡镇
  if (roleType === 2 && townIds.length > 0) {
    const placeholders = townIds.map(() => '?').join(',');
    whereSql += ` AND dr.town_id IN (${placeholders})`;
    params.push(...townIds);
  }

  const countSql = `SELECT COUNT(*) as total FROM drone_realname_registry dr ${whereSql}`;
  const dataSql = `
    SELECT dr.*, tl.town_name
    FROM drone_realname_registry dr
    LEFT JOIN town_list tl ON dr.town_id = tl.id
    ${whereSql}
    ORDER BY dr.create_time DESC
    LIMIT ? OFFSET ?
  `;

  db.query(countSql, params, (err, countResult) => {
    if (err) {
      return res.json({ code: -1, msg: '查询失败：' + err.message });
    }

    db.query(dataSql, [...params, pageSize, offset], (err, dataResult) => {
      if (err) {
        return res.json({ code: -1, msg: '查询失败：' + err.message });
      }

      // 转换图片路径
      const convertToUrl = (path) => {
        if (!path) return '';
        if (path.startsWith('http://') || path.startsWith('https://')) {
          return path;
        }
        const filename = path.split(/[/\\]/).pop();
        return `http://192.168.1.115:3000/uploads/${filename}`;
      };

      dataResult.forEach(item => {
        item.id_card_front_url = convertToUrl(item.id_card_front_url);
        item.id_card_back_url = convertToUrl(item.id_card_back_url);
        item.drone_img_url = convertToUrl(item.drone_img_url);
        item.drone_sn_img_url = convertToUrl(item.drone_sn_img_url);
      });

      res.json({
        code: 0,
        data: {
          list: dataResult,
          total: countResult[0].total,
          page: page,
          pageSize: pageSize
        }
      });
    });
  });
});

// 审批无人机登记（升级版，记录乡镇信息）
app.post('/api/approveDrone', (req, res) => {
  const { id, adminId, adminName, townId, townName, action, remark } = req.body;

  if (!id || !adminId || !action) {
    return res.json({ code: -1, msg: '缺少必要参数' });
  }

  if (action !== 'approve' && action !== 'reject') {
    return res.json({ code: -1, msg: '审批动作无效' });
  }

  const approvalStatus = action === 'approve' ? 1 : 2;

  const updateSql = `
    UPDATE drone_realname_registry
    SET approval_status = ?, approval_time = NOW(), approval_remark = ?
    WHERE id = ?
  `;

  db.query(updateSql, [approvalStatus, remark || '', id], (err, result) => {
    if (err) {
      return res.json({ code: -1, msg: '审批失败：' + err.message });
    }

    if (result.affectedRows === 0) {
      return res.json({ code: -1, msg: '未找到该记录' });
    }

    const logSql = `
      INSERT INTO approval_log (approve_type, record_id, town_id, town_name, admin_id, admin_name, action, remark)
      VALUES ('drone', ?, ?, ?, ?, ?, ?, ?)
    `;

    db.query(logSql, [id, townId, townName, adminId, adminName, action, remark || ''], (logErr) => {
      if (logErr) {
        console.log('审批日志记录失败：', logErr);
      }
    });

    res.json({ code: 0, msg: action === 'approve' ? '审批通过' : '已拒绝' });
  });
});

// 获取待审批的飞行报备（按乡镇筛选）
app.get('/api/getPendingFlightReports', (req, res) => {
  const adminId = parseInt(req.query.adminId);
  const roleType = parseInt(req.query.roleType);
  const townIds = req.query.townIds ? JSON.parse(req.query.townIds) : [];

  let sql = `
    SELECT fr.*, tl.town_name as user_town_name
    FROM flight_report fr
    LEFT JOIN town_list tl ON fr.user_town_id = tl.id
    WHERE fr.report_status = 0
  `;
  let params = [];

  if (roleType === 2 && townIds.length > 0) {
    const placeholders = townIds.map(() => '?').join(',');
    sql += ` AND fr.user_town_id IN (${placeholders})`;
    params.push(...townIds);
  }

  sql += ' ORDER BY fr.create_time DESC';

  db.query(sql, params, (err, results) => {
    if (err) {
      return res.json({ code: -1, msg: '查询失败：' + err.message });
    }
    res.json({ code: 0, data: results });
  });
});

// 获取所有飞行报备（分页，按乡镇筛选）
app.get('/api/getAllFlightReports', (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const pageSize = parseInt(req.query.pageSize) || 10;
  const status = req.query.status;
  const keyword = req.query.keyword;
  const adminId = parseInt(req.query.adminId);
  const roleType = parseInt(req.query.roleType);
  const townIds = req.query.townIds ? JSON.parse(req.query.townIds) : [];

  const offset = (page - 1) * pageSize;

  let whereSql = 'WHERE 1=1';
  let params = [];

  if (status !== undefined && status !== '') {
    whereSql += ' AND fr.report_status = ?';
    params.push(status);
  }

  if (keyword) {
    whereSql += ' AND (fr.user_name LIKE ? OR fr.user_id_card LIKE ? OR fr.drone_sn LIKE ? OR fr.flight_address LIKE ?)';
    const keywordParam = `%${keyword}%`;
    params.push(keywordParam, keywordParam, keywordParam, keywordParam);
  }

  if (roleType === 2 && townIds.length > 0) {
    const placeholders = townIds.map(() => '?').join(',');
    whereSql += ` AND fr.user_town_id IN (${placeholders})`;
    params.push(...townIds);
  }

  const countSql = `SELECT COUNT(*) as total FROM flight_report fr ${whereSql}`;
  const dataSql = `
    SELECT fr.*, tl.town_name as user_town_name
    FROM flight_report fr
    LEFT JOIN town_list tl ON fr.user_town_id = tl.id
    ${whereSql}
    ORDER BY fr.create_time DESC
    LIMIT ? OFFSET ?
  `;

  db.query(countSql, params, (err, countResult) => {
    if (err) {
      return res.json({ code: -1, msg: '查询失败：' + err.message });
    }

    db.query(dataSql, [...params, pageSize, offset], (err, dataResult) => {
      if (err) {
        return res.json({ code: -1, msg: '查询失败：' + err.message });
      }

      res.json({
        code: 0,
        data: {
          list: dataResult,
          total: countResult[0].total,
          page: page,
          pageSize: pageSize
        }
      });
    });
  });
});

// 获取审批历史
app.get('/api/getApprovalHistory', (req, res) => {
  const adminId = parseInt(req.query.adminId);
  const roleType = parseInt(req.query.roleType);
  const townIds = req.query.townIds ? JSON.parse(req.query.townIds) : [];
  const page = parseInt(req.query.page) || 1;
  const pageSize = parseInt(req.query.pageSize) || 20;

  const offset = (page - 1) * pageSize;

  console.log('=== 审批历史查询请求参数 ===');
  console.log('adminId:', adminId);
  console.log('roleType:', roleType);
  console.log('townIds:', townIds);
  console.log('page:', page, 'pageSize:', pageSize);

  let whereSql = 'WHERE 1=1';
  let params = [];

  if (roleType === 2 && townIds.length > 0) {
    // 乡镇管理员只看自己管理乡镇的历史
    // 通过 JOIN 的乡镇 ID 来筛选，而不是 approval_log 表的 town_id
    const placeholders = townIds.map(() => '?').join(',');
    whereSql += ` AND (dr.town_id IN (${placeholders}) OR fr.user_town_id IN (${placeholders}))`;
    params.push(...townIds, ...townIds);
  }

  const countSql = `
    SELECT COUNT(*) as total
    FROM approval_log al
    LEFT JOIN drone_realname_registry dr ON al.approve_type = 'drone' AND al.record_id = dr.id
    LEFT JOIN flight_report fr ON al.approve_type = 'flight' AND al.record_id = fr.id
    ${whereSql}
  `;

  const dataSql = `
    SELECT
      al.*,
      CASE
        WHEN al.approve_type = 'drone' THEN dr.name
        WHEN al.approve_type = 'flight' THEN fr.user_name
      END AS user_name,
      CASE
        WHEN al.approve_type = 'drone' THEN dr.phone
        WHEN al.approve_type = 'flight' THEN fr.user_phone
      END AS user_phone,
      CASE
        WHEN al.approve_type = 'drone' THEN dr.drone_type
        WHEN al.approve_type = 'flight' THEN fr.drone_type
      END AS drone_type,
      CASE
        WHEN al.approve_type = 'drone' THEN dr.town
        WHEN al.approve_type = 'flight' THEN fr.user_town
      END AS user_town
    FROM approval_log al
    LEFT JOIN drone_realname_registry dr ON al.approve_type = 'drone' AND al.record_id = dr.id
    LEFT JOIN flight_report fr ON al.approve_type = 'flight' AND al.record_id = fr.id
    ${whereSql}
    ORDER BY al.create_time DESC
    LIMIT ? OFFSET ?
  `;

  console.log('=== 审批历史查询SQL ===');
  console.log('COUNT SQL:', countSql);
  console.log('COUNT 参数:', params);
  console.log('DATA SQL:', dataSql);
  console.log('DATA 参数:', [...params, pageSize, offset]);

  db.query(countSql, params, (err, countResult) => {
    if (err) {
      console.log('审批历史数量查询失败:', err.message);
      return res.json({ code: -1, msg: '查询失败：' + err.message });
    }

    console.log('=== COUNT 查询结果 ===');
    console.log('总数:', countResult[0].total);

    db.query(dataSql, [...params, pageSize, offset], (err, dataResult) => {
      if (err) {
        console.log('审批历史数据查询失败:', err.message);
        return res.json({ code: -1, msg: '查询失败：' + err.message });
      }

      console.log('=== DATA 查询结果 ===');
      console.log('结果数量:', dataResult.length);
      if (dataResult.length > 0) {
        console.log('第一条记录:', JSON.stringify(dataResult[0], null, 2));
      }

      res.json({
        code: 0,
        data: {
          list: dataResult,
          total: countResult[0].total,
          page: page,
          pageSize: pageSize
        }
      });
    });
  });
});

// 获取统计数据
app.get('/api/getStatistics', (req, res) => {
  const adminId = parseInt(req.query.adminId);
  const roleType = parseInt(req.query.roleType);
  const townIds = req.query.townIds ? JSON.parse(req.query.townIds) : [];

  let whereCondition = '';
  let params = [];

  if (roleType === 2 && townIds.length > 0) {
    const placeholders = townIds.map(() => '?').join(',');
    whereCondition = `WHERE town_id IN (${placeholders})`;
    params.push(...townIds);
  }

  const droneSql = `
    SELECT
      COUNT(*) as total,
      SUM(CASE WHEN approval_status = 0 THEN 1 ELSE 0 END) as pending,
      SUM(CASE WHEN approval_status = 1 THEN 1 ELSE 0 END) as approved,
      SUM(CASE WHEN approval_status = 2 THEN 1 ELSE 0 END) as rejected
    FROM drone_realname_registry
    ${whereCondition}
  `;

  const flightSql = `
    SELECT
      COUNT(*) as total,
      SUM(CASE WHEN report_status = 0 THEN 1 ELSE 0 END) as pending,
      SUM(CASE WHEN report_status = 1 THEN 1 ELSE 0 END) as approved,
      SUM(CASE WHEN report_status = 2 THEN 1 ELSE 0 END) as rejected
    FROM flight_report
    ${whereCondition}
  `;

  db.query(droneSql, params, (droneErr, droneResult) => {
    if (droneErr) {
      return res.json({ code: -1, msg: '查询失败：' + droneErr.message });
    }

    db.query(flightSql, params, (flightErr, flightResult) => {
      if (flightErr) {
        return res.json({ code: -1, msg: '查询失败：' + flightErr.message });
      }

      res.json({
        code: 0,
        data: {
          drone: droneResult[0],
          flight: flightResult[0]
        }
      });
    });
  });
});

// ==================== 超级管理员接口（管理乡镇管理员）====================

// 获取所有管理员列表
app.get('/api/getAdminList', (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const pageSize = parseInt(req.query.pageSize) || 20;
  const keyword = req.query.keyword;
  const offset = (page - 1) * pageSize;

  let whereSql = 'WHERE 1=1';
  let params = [];

  if (keyword) {
    whereSql += ' AND (username LIKE ? OR real_name LIKE ?)';
    const keywordParam = `%${keyword}%`;
    params.push(keywordParam, keywordParam);
  }

  const countSql = `SELECT COUNT(*) as total FROM admin_user ${whereSql}`;
  const dataSql = `
    SELECT * FROM admin_user
    ${whereSql}
    ORDER BY create_time DESC
    LIMIT ? OFFSET ?
  `;

  db.query(countSql, params, (err, countResult) => {
    if (err) {
      return res.json({ code: -1, msg: '查询失败：' + err.message });
    }

    db.query(dataSql, [...params, pageSize, offset], (err, dataResult) => {
      if (err) {
        return res.json({ code: -1, msg: '查询失败：' + err.message });
      }

      // 获取每个管理员管理的乡镇
      const adminIds = dataResult.map(a => a.id);
      if (adminIds.length > 0) {
        const townSql = `
          SELECT atr.admin_id, GROUP_CONCAT(tl.town_name) as towns
          FROM admin_town_relation atr
          JOIN town_list tl ON atr.town_id = tl.id
          WHERE atr.admin_id IN (?)
          GROUP BY atr.admin_id
        `;
        db.query(townSql, [adminIds], (townErr, townResults) => {
          if (!townErr) {
            const townMap = {};
            townResults.forEach(t => {
              townMap[t.admin_id] = t.towns;
            });
            dataResult.forEach(admin => {
              admin.managedTowns = townMap[admin.id] || '';
            });
          }
          res.json({
            code: 0,
            data: {
              list: dataResult,
              total: countResult[0].total,
              page: page,
              pageSize: pageSize
            }
          });
        });
      } else {
        res.json({
          code: 0,
          data: {
            list: [],
            total: 0,
            page: page,
            pageSize: pageSize
          }
        });
      }
    });
  });
});

// 添加管理员
app.post('/api/addAdmin', (req, res) => {
  const { username, password, realName, phone, roleType, townIds } = req.body;

  if (!username || !password || !realName || !roleType) {
    return res.json({ code: -1, msg: '缺少必要参数' });
  }

  const passwordMd5 = crypto.createHash('md5').update(password).digest('hex');

  const insertAdminSql = `
    INSERT INTO admin_user (username, password, real_name, phone, role_type)
    VALUES (?, ?, ?, ?, ?)
  `;

  db.query(insertAdminSql, [username, passwordMd5, realName, phone || null, roleType], (err, result) => {
    if (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        return res.json({ code: -1, msg: '用户名已存在' });
      }
      return res.json({ code: -1, msg: '添加失败：' + err.message });
    }

    const adminId = result.insertId;

    // 如果是乡镇管理员，添加乡镇关联
    if (roleType === 2 && townIds && townIds.length > 0) {
      const relationSql = `
        INSERT INTO admin_town_relation (admin_id, town_id)
        VALUES ?
      `;
      const relations = townIds.map(townId => [adminId, townId]);
      db.query(relationSql, [relations], (relationErr) => {
        if (relationErr) {
          console.log('添加乡镇关联失败：', relationErr);
        }
      });
    }

    res.json({ code: 0, msg: '添加成功' });
  });
});

// 编辑管理员
app.post('/api/updateAdmin', (req, res) => {
  const { adminId, realName, phone, status, townIds } = req.body;

  if (!adminId) {
    return res.json({ code: -1, msg: '缺少管理员ID' });
  }

  const updateSql = `
    UPDATE admin_user
    SET real_name = ?, phone = ?, status = ?
    WHERE id = ?
  `;

  db.query(updateSql, [realName, phone || null, status, adminId], (err, result) => {
    if (err) {
      return res.json({ code: -1, msg: '更新失败：' + err.message });
    }

    // 更新乡镇关联
    if (townIds) {
      const deleteSql = 'DELETE FROM admin_town_relation WHERE admin_id = ?';
      db.query(deleteSql, [adminId], (deleteErr) => {
        if (!deleteErr && townIds.length > 0) {
          const insertSql = `
            INSERT INTO admin_town_relation (admin_id, town_id)
            VALUES ?
          `;
          const relations = townIds.map(townId => [adminId, townId]);
          db.query(insertSql, [relations], (insertErr) => {
            if (insertErr) {
              console.log('更新乡镇关联失败：', insertErr);
            }
          });
        }
      });
    }

    res.json({ code: 0, msg: '更新成功' });
  });
});

// 重置管理员密码
app.post('/api/resetAdminPassword', (req, res) => {
  const { adminId, newPassword } = req.body;

  if (!adminId || !newPassword) {
    return res.json({ code: -1, msg: '缺少必要参数' });
  }

  const passwordMd5 = crypto.createHash('md5').update(newPassword).digest('hex');

  const sql = 'UPDATE admin_user SET password = ? WHERE id = ?';

  db.query(sql, [passwordMd5, adminId], (err, result) => {
    if (err) {
      return res.json({ code: -1, msg: '重置失败：' + err.message });
    }

    if (result.affectedRows === 0) {
      return res.json({ code: -1, msg: '未找到该管理员' });
    }

    res.json({ code: 0, msg: '密码重置成功' });
  });
});

// ==================== 用户登录接口 ====================

// 手机号快速登录
app.post('/api/userLogin', (req, res) => {
  const { phone, code } = req.body;

  if (!phone) {
    return res.json({ code: -1, msg: '手机号不能为空' });
  }

  if (!code) {
    return res.json({ code: -1, msg: '请输入验证码' });
  }

  // 验证验证码
  const storedCode = smsCodes.get(phone);
  if (!storedCode) {
    return res.json({ code: -1, msg: '请先获取验证码' });
  }

  // 检查验证码是否过期（5分钟）
  const now = Date.now();
  if (now - storedCode.createTime > 5 * 60 * 1000) {
    smsCodes.delete(phone);
    return res.json({ code: -1, msg: '验证码已过期，请重新获取' });
  }

  // 验证验证码是否正确
  if (storedCode.code !== code) {
    return res.json({ code: -1, msg: '验证码不正确' });
  }

  // 验证成功，清除验证码
  smsCodes.delete(phone);

  // 验证通过，继续登录流程

  // 检查是否为管理员账号
  const adminSql = 'SELECT id, username, real_name, phone, role_type, status FROM admin_user WHERE phone = ? AND status = 1';

  db.query(adminSql, [phone], (adminErr, adminResults) => {
    let isAdmin = false;
    let adminInfo = null;

    if (!adminErr && adminResults.length > 0) {
      // 该手机号是管理员
      isAdmin = true;
      adminInfo = adminResults[0];

      // 获取管理员管理的乡镇列表
      const getTownsAndLogin = () => {
        let managedTowns = [];
        if (adminInfo.role_type === 1) {
          // 超级管理员可以管理所有乡镇
          db.query('SELECT id, town_name FROM town_list WHERE status = 1', [], (townErr, townResults) => {
            if (!townErr) {
              managedTowns = townResults;
            }
            sendAdminLoginResponse(managedTowns);
          });
        } else {
          // 乡镇管理员只能管理分配的乡镇
          const townSql = `
            SELECT tl.id, tl.town_name
            FROM admin_town_relation atr
            JOIN town_list tl ON atr.town_id = tl.id
            WHERE atr.admin_id = ?
          `;
          db.query(townSql, [adminInfo.id], (townErr, townResults) => {
            if (!townErr) {
              managedTowns = townResults;
            }
            sendAdminLoginResponse(managedTowns);
          });
        }
      };

      const sendAdminLoginResponse = (towns) => {
        res.json({
          code: 0,
          msg: '登录成功',
          data: {
            isAdmin: true,
            adminId: adminInfo.id,
            username: adminInfo.username,
            realName: adminInfo.real_name,
            phone: adminInfo.phone,
            roleType: adminInfo.role_type,
            managedTowns: towns,
            isNewUser: false
          }
        });
      };

      getTownsAndLogin();
      return;
    }

    // 非管理员，查询普通用户
    const selectSql = 'SELECT * FROM `user` WHERE phone = ?';

    db.query(selectSql, [phone], (err, results) => {
      if (err) {
        console.log('查询用户失败：', err);
        return res.json({ code: -1, msg: '登录失败：' + err.message });
      }

      if (results.length === 0) {
      // 用户不存在，自动注册
      const insertSql = 'INSERT INTO `user` (phone, nickname, last_login_time) VALUES (?, ?, NOW())';
      const nickname = '用户' + phone.substr(-4); // 使用手机号后4位作为默认昵称

      db.query(insertSql, [phone, nickname], (insertErr, insertResult) => {
        if (insertErr) {
          console.log('注册用户失败：', insertErr);
          return res.json({ code: -1, msg: '注册失败：' + insertErr.message });
        }

        const userId = insertResult.insertId;
        console.log(`✅ 新用户注册成功！userId=${userId}, phone=${phone}`);

        // 更新最后登录时间
        const updateLoginTimeSql = 'UPDATE `user` SET last_login_time = NOW() WHERE id = ?';
        db.query(updateLoginTimeSql, [userId]);

        res.json({
          code: 0,
          msg: '登录成功',
          data: {
            isAdmin: false,
            userId: userId,
            phone: phone,
            nickname: nickname,
            isNewUser: true
          }
        });
      });
    } else {
        // 用户已存在，更新登录时间
        const userId = results[0].id;
        const updateSql = 'UPDATE `user` SET last_login_time = NOW() WHERE id = ?';

        db.query(updateSql, [userId], (updateErr) => {
          if (updateErr) {
            console.log('更新登录时间失败：', updateErr);
          }
        });

        console.log(`✅ 用户登录成功！userId=${userId}, phone=${phone}`);

        res.json({
          code: 0,
          msg: '登录成功',
          data: {
            isAdmin: false,
            userId: results[0].id,
            phone: results[0].phone,
            nickname: results[0].nickname || '用户' + phone.substr(-4),
            avatar: results[0].avatar,
            isNewUser: false
          }
        });
      }
    });
  });
});

// 获取用户信息
app.get('/api/getUserInfo', (req, res) => {
  const userId = req.query.userId;

  if (!userId) {
    return res.json({ code: -1, msg: '用户ID不能为空' });
  }

  const sql = 'SELECT * FROM `user` WHERE id = ?';

  db.query(sql, [userId], (err, results) => {
    if (err) {
      return res.json({ code: -1, msg: '查询失败：' + err.message });
    }

    if (results.length === 0) {
      return res.json({ code: -1, msg: '用户不存在' });
    }

    res.json({
      code: 0,
      data: results[0]
    });
  });
});

// 启动服务（HTTPS + HTTP 双端口）
const SSL_KEY = '/etc/letsencrypt/live/www.yunhedrone.asia/privkey.pem';
const SSL_CERT = '/etc/letsencrypt/live/www.yunhedrone.asia/fullchain.pem';

// 检查是否存在 SSL 证书，如果存在则启动 HTTPS，否则只启动 HTTP
if (fs.existsSync(SSL_KEY) && fs.existsSync(SSL_CERT)) {
  // HTTPS 服务
  const httpsOptions = {
    key: fs.readFileSync(SSL_KEY),
    cert: fs.readFileSync(SSL_CERT)
  };

  const httpsServer = https.createServer(httpsOptions, app);
  httpsServer.listen(443, '0.0.0.0', () => {
    console.log('=====================================================');
    console.log('✅ HTTPS 服务已启动: 0.0.0.0:443');
    console.log('✅ 访问地址：https://www.yunhedrone.asia');
    console.log('✅ 图片保存路径：', SAVE_DIR);
    console.log('=====================================================');
  });
} else {
  console.log('⚠️  未找到 SSL 证书，仅启动 HTTP 服务');
  console.log('⚠️  如需 HTTPS，请配置域名并获取 SSL 证书');
  console.log('⚠️  证书路径：', SSL_KEY);
}

// HTTP 服务（云托管会自动设置 PORT 环境变量）
const PORT = process.env.PORT || 80;
console.log('PORT 环境变量:', process.env.PORT);
console.log('监听端口:', PORT);
app.listen(PORT, '0.0.0.0', () => {
  console.log('=====================================================');
  console.log(`HTTP 服务已启动: 0.0.0.0:${PORT}`);
  console.log(`✅ 云托管端口: ${PORT}`);
  console.log('=====================================================');
});
