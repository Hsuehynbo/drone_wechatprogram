// 无人机品牌和型号数据
module.exports = {
  brands: [
    {
      id: 1,
      name: '大疆创新（DJI）',
      models: [
        { id: 'dji-mavic3', name: 'Mavic 3', weight: '895g', platform: '多旋翼', type: '消费级' },
        { id: 'dji-mavic3-pro', name: 'Mavic 3 Pro', weight: '915g', platform: '多旋翼', type: '消费级' },
        { id: 'dji-air3', name: 'Air 3', weight: '895g', platform: '多旋翼', type: '消费级' },
        { id: 'dji-mini3-pro', name: 'Mini 3 Pro', weight: '249g', platform: '多旋翼', type: '消费级' },
        { id: 'dji-mini4-pro', name: 'Mini 4 Pro', weight: '249g', platform: '多旋翼', type: '消费级' },
        { id: 'dji-avata2', name: 'Avata 2', weight: '376g', platform: '多旋翼', type: '消费级' },
        { id: 'dji-avata2-thermal', name: 'Avata 2 Thermal', weight: '375g', platform: '多旋翼', type: '消费级' },
        { id: 'dji-matrice300', name: 'Matrice 300 RTK', weight: '2770g', platform: '多旋翼', type: '行业级' },
        { id: 'dji-matrice350', name: 'Matrice 350 RTK', weight: '3770g', platform: '多旋翼', type: '行业级' },
        { id: 'dji-phantom4', name: 'Phantom 4', weight: '1375g', platform: '多旋翼', type: '消费级' },
        { id: 'dji-other', name: '其他', weight: '', platform: '多旋翼', type: '消费级' }
      ]
    },
    {
      id: 2,
      name: '道通智能',
      models: [
        { id: 'autel-evo-ii', name: 'EVO II', weight: '970g', platform: '多旋翼', type: '消费级' },
        { id: 'autel-evo-nano', name: 'EVO Nano', weight: '249g', platform: '多旋翼', type: '消费级' },
        { id: 'autel-dragonfish', name: 'Dragonfish', weight: '4200g', platform: '多旋翼', type: '行业级' },
        { id: 'autel-other', name: '其他', weight: '', platform: '多旋翼', type: '消费级' }
      ]
    },
    {
      id: 3,
      name: '零度智控',
      models: [
        { id: 'zero-dobby', name: 'Dobby', weight: '199g', platform: '多旋翼', type: '消费级' },
        { id: 'zero-vocal', name: 'Vocal', weight: '195g', platform: '多旋翼', type: '消费级' },
        { id: 'zero-other', name: '其他', weight: '', platform: '多旋翼', type: '消费级' }
      ]
    },
    {
      id: 4,
      name: '亿航智能',
      models: [
        { id: 'ehang-184', name: 'GHOSTDRONE 184', weight: '239g', platform: '多旋翼', type: '消费级' },
        { id: 'ehang-216', name: 'GHOSTDRONE 216', weight: '388g', platform: '多旋翼', type: '消费级' },
        { id: 'ehang-other', name: '其他', weight: '', platform: '多旋翼', type: '消费级' }
      ]
    },
    {
      id: 5,
      name: '普宙智能',
      models: [
        { id: 'proscenic-titan', name: 'TITAN', weight: '2500g', platform: '多旋翼', type: '消费级' },
        { id: 'proscenic-other', name: '其他', weight: '', platform: '多旋翼', type: '消费级' }
      ]
    },
    {
      id: 6,
      name: '道通智能',
      models: [
        { id: 'autel-evo-ii', name: 'EVO II', weight: '970g', platform: '多旋翼', type: '消费级' },
        { id: 'autel-robotics', name: 'Dragonfish', weight: '4200g', platform: '多旋翼', type: '行业级' },
        { id: 'autel-other2', name: '其他', weight: '', platform: '多旋翼', type: '消费级' }
      ]
    },
    {
      id: 7,
      name: '疆海智能',
      models: [
        { id: 'hanhe-x5', name: 'X5', weight: '1500g', platform: '多旋翼', type: '消费级' },
        { id: 'hanhe-other', name: '其他', weight: '', platform: '多旋翼', type: '消费级' }
      ]
    },
    {
      id: 99,
      name: '其他品牌',
      models: [
        { id: 'brand-other', name: '其他', weight: '', platform: '多旋翼', type: '消费级' }
      ]
    }
  ],

  // 平台分类
  platforms: ['多旋翼', '固定翼', '垂直起降', '复合翼', '飞艇', '其他'],

  // 重量分类
  weightCategories: [
    { id: 1, name: '0-250g (微型)' },
    { id: 2, name: '250g-2kg (轻型)' },
    { id: 3, name: '2kg-7kg (中型)' },
    { id: 4, name: '7kg-25kg (大型)' },
    { id: 5, name: '25kg以上 (重型)' }
  ],

  // 保险状态
  insuranceStatus: [
    { id: 0, name: '未购买' },
    { id: 1, name: '已购买' },
    { id: 2, name: '保单审核中' },
    { id: 3, name: '已过期' }
  ],

  // 用途分类（扩展原有用途）
  purposeCategories: [
    { id: 1, name: '个人娱乐', description: '个人航拍、娱乐飞行' },
    { id: 2, name: '农业植保', description: '农药喷洒、农田监测' },
    { id: 3, name: '航拍测绘', description: '地形测绘、三维建模' },
    { id: 4, name: '电力巡检', description: '电力线路巡检' },
    { id: 5, name: '应急救援', description: '搜索救援、灾害评估' },
    { id: 6, name: '物流配送', description: '货物运输、快递配送' },
    { id: 7, name: '新闻直播', description: '新闻采访、现场直播' },
    { id: 8, name: '警用安防', description: '治安巡逻、监控追踪' },
    { id: 9, name: '科研实验', description: '气象观测、科学实验' },
    { id: 10, name: '其他用途', description: '其他合法用途' }
  ]
};
