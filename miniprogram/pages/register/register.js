// 引入配置文件和数据文件
const config = require('../../config/config.js');
const droneData = require('../../data/droneData.js');
const cloudFunc = require('../../utils/cloud-func.js');

Page({
  data: {
    // 所属类别
    ownerTypeList: ['个人所有', '单位所有'],
    ownerTypeIndex: 0,

    // UOM状态
    uomStatusList: ['未登记', '已登记', '审核中', '已审核通过'],

    // 无人机品牌和型号
    brands: droneData.brands,
    brandIndex: null,
    currentModels: [],
    filteredModels: [],
    modelIndex: null,
    modelSearchKeyword: '',
    isOtherBrand: false,
    isOtherModel: false,
    customModelInput: '',

    // 平台分类
    platforms: droneData.platforms,
    platformIndex: null,

    // 重量分类
    weightCategories: droneData.weightCategories,
    weightIndex: null,

    // 保险状态
    insuranceStatus: droneData.insuranceStatus,
    insuranceIndex: null,

    // 用途分类
    purposeCategories: droneData.purposeCategories,
    purposeIndex: null,

    // 表单数据
    form: {
      owner_type: '',
      name: '',
      id_card: '',
      town: '',
      phone: '',
      uom_id: '',
      uom_status: '',
      drone_brand: '',
      drone_model: '',
      drone_type: '',
      sn: '',
      flight_controller_sn: '',
      platform_type: '',
      weight_category: '',
      insurance_status: '',
      insurance_end_date: '',
      use_purpose: '',
      purpose_category: '',
      address: '',
      contact_name: '',
      contact_id_card: '',
      id_card_front_url: '',
      id_card_back_url: '',
      drone_img_url: '',
      drone_sn_img_url: '',
      uom_screenshot_url: '',
      approval_status: '',
      town_id: 0
    },
    townIndex: 0,
    townList: [
      { id: 1, town_name: '浮云街道' },
      { id: 2, town_name: '元和街道' },
      { id: 3, town_name: '白龙山街道' },
      { id: 4, town_name: '凤凰山街道' },
      { id: 5, town_name: '安溪畲族乡' },
      { id: 6, town_name: '雾溪畲族乡' },
      { id: 7, town_name: '紧水滩镇' },
      { id: 8, town_name: '石塘镇' },
      { id: 9, town_name: '崇头镇' },
      { id: 10, town_name: '赤石乡' }
    ],
    useIndex: 0,
    useList: ['个人娱乐', '农业植保', '航拍测绘', '电力巡检', '应急救援', '其他'],
    isSubmitting: false,
    isSavingDraft: false,
    editId: null // 编辑时的申请ID
  },

  onLoad(options) {
    console.log('register.js onLoad, options:', options);
    
    // 如果有编辑ID，加载申请数据
    if (options.id) {
      console.log('检测到编辑ID，进入编辑模式:', options.id);
      this.setData({ editId: options.id });
      this.loadApplicationData(options.id);
      return;
    }

    // 否则加载草稿数据
    this.loadDraft();

    // 获取登录用户的手机号并自动填充
    const userInfo = wx.getStorageSync('userInfo');
    if (userInfo && userInfo.phone) {
      this.setData({ 'form.phone': userInfo.phone });
      console.log('已自动填充登录用户的手机号:', userInfo.phone);
    }
    // 设置默认值
    this.setData({
      'form.owner_type': this.data.ownerTypeList[0],
      'form.town': this.data.townList[0].town_name,
      'form.town_id': this.data.townList[0].id,
      'form.uom_status': this.data.uomStatusList[0],
      'form.use_purpose': this.data.useList[0]
    });
    console.log('初始设置完成')
  },

  // 加载申请数据（用于编辑）
  loadApplicationData(id) {
    wx.setNavigationBarTitle({ title: '修改无人机登记申请' });
    cloudFunc.getReportDetail({ id }).then(res => {
      if (res.code === 0 && res.data) {
        const data = res.data;
        
        // 为空字段设置默认值
        this.setData({
          'form.owner_type': data.owner_type || this.data.ownerTypeList[0],
          'form.name': data.name || '',
          'form.id_card': data.id_card || '',
          'form.contact_name': data.contact_name || '',
          'form.contact_id_card': data.contact_id_card || '',
          'form.phone': data.phone || '',
          'form.town': data.town || this.data.townList[0].town_name,
          'form.town_id': data.town_id || this.data.townList[0].id,
          'form.uom_id': data.uom_id || '',
          'form.uom_status': data.uom_status || this.data.uomStatusList[0],
          'form.drone_brand': data.drone_brand || '',
          'form.drone_model': data.drone_model || '',
          'form.platform_type': data.platform_type || '',
          'form.weight_category': data.weight_category || '',
          'form.sn': data.sn || '',
          'form.flight_controller_sn': data.flight_controller_sn || '',
          'form.insurance_status': data.insurance_status || '',
          'form.insurance_end_date': data.insurance_end_date || '',
          'form.use_purpose': data.use_purpose || this.data.useList[0],
          'form.purpose_category': data.purpose_category || '',
          'form.address': data.address || '',
          'form.id_card_front_url': data.id_card_front_url || '',
          'form.id_card_back_url': data.id_card_back_url || '',
          'form.drone_img_url': data.drone_img_url || '',
          'form.drone_sn_img_url': data.drone_sn_img_url || '',
          'form.uom_screenshot_url': data.uom_screenshot_url || ''
        });

        // 设置下拉框的索引
        this.setFormIndexes();
        console.log('已加载申请数据:', data);
      }
    }).catch(err => {
      console.error('加载申请数据失败:', err);
      wx.showToast({ title: '加载数据失败', icon: 'none' });
    });
  },

  // 加载草稿数据
  loadDraft() {
    const draft = wx.getStorageSync('droneRegistrationDraft');
    if (draft) {
      wx.showModal({
        title: '发现草稿',
        content: '是否恢复上次暂存的草稿？',
        success: (res) => {
          if (res.confirm) {
            this.setData({ form: draft });
            this.setFormIndexes();
            console.log('已加载草稿数据');
          } else {
            // 清除草稿
            wx.removeStorageSync('droneRegistrationDraft');
          }
        }
      });
    }
  },

  // 保存草稿
  saveDraft() {
    this.setData({ isSavingDraft: true });

    setTimeout(() => {
      try {
        wx.setStorageSync('droneRegistrationDraft', this.data.form);
        wx.showToast({
          title: '草稿已保存',
          icon: 'success'
        });
        console.log('草稿已保存');
      } catch (err) {
        wx.showToast({
          title: '保存失败',
          icon: 'none'
        });
        console.error('保存草稿失败:', err);
      }

      this.setData({ isSavingDraft: false });
    }, 500);
  },

  // 设置表单下拉框的索引
  setFormIndexes() {
    const form = this.data.form;
    console.log('setFormIndexes 开始，表单数据:', form);

    // 设置所属类别索引
    if (form.owner_type) {
      const ownerTypeIndex = this.data.ownerTypeList.indexOf(form.owner_type);
      console.log('所属类别:', form.owner_type, '索引:', ownerTypeIndex);
      if (ownerTypeIndex >= 0) {
        this.setData({ ownerTypeIndex });
      }
    }

    // 设置乡镇索引
    if (form.town) {
      const townIndex = this.data.townList.findIndex(t => t.town_name === form.town);
      if (townIndex >= 0) {
        this.setData({ townIndex });
      }
    }

    // 设置用途索引
    if (form.use_purpose) {
      const useIndex = this.data.useList.indexOf(form.use_purpose);
      if (useIndex >= 0) {
        this.setData({ useIndex });
      }
    }

    // 设置平台分类索引
    if (form.platform_type) {
      const platformIndex = this.data.platforms.findIndex(p => p.name === form.platform_type);
      if (platformIndex >= 0) {
        this.setData({ platformIndex });
      }
    }

    // 设置重量分类索引
    if (form.weight_category) {
      const weightIndex = this.data.weightCategories.findIndex(w => w.name === form.weight_category);
      if (weightIndex >= 0) {
        this.setData({ weightIndex });
      }
    }

    // 设置保险状态索引
    if (form.insurance_status) {
      const insuranceIndex = this.data.insuranceStatus.findIndex(i => i.name === form.insurance_status);
      if (insuranceIndex >= 0) {
        this.setData({ insuranceIndex });
      }
    }

    // 设置UOM状态索引
    if (form.uom_status) {
      const uomStatusIndex = this.data.uomStatusList.indexOf(form.uom_status);
      if (uomStatusIndex >= 0) {
        this.setData({ uomStatusIndex: uomStatusIndex });
      }
    }

    // 设置品牌和型号索引
    if (form.drone_brand) {
      const brandIndex = this.data.brands.findIndex(b => b.name === form.drone_brand);
      console.log('无人机品牌:', form.drone_brand, '品牌索引:', brandIndex);
      if (brandIndex >= 0) {
        this.setData({ 
          brandIndex,
          currentModels: this.data.brands[brandIndex].models,
          filteredModels: this.data.brands[brandIndex].models
        });
        
        // 设置型号索引
        if (form.drone_model) {
          const modelIndex = this.data.brands[brandIndex].models.findIndex(m => m.name === form.drone_model);
          console.log('无人机型号:', form.drone_model, '型号索引:', modelIndex);
          if (modelIndex >= 0) {
            this.setData({ modelIndex });
          }
        }
      }
    }

    console.log('setFormIndexes 完成');
  },

  // 所属类别变化
  bindOwnerTypeChange(e) {
    const index = parseInt(e.detail.value);
    const ownerType = this.data.ownerTypeList[index];
    this.setData({ ownerTypeIndex: index, 'form.owner_type': ownerType });
    console.log('所属类别：', ownerType);
  },

  // 品牌选择变化
  bindBrandChange(e) {
    const index = parseInt(e.detail.value);
    const brand = this.data.brands[index];
    const isOtherBrand = brand.name === '其他品牌';

    this.setData({
      brandIndex: index,
      currentModels: brand.models,
      filteredModels: brand.models,
      'form.drone_brand': brand.name,
      'form.drone_model': '',
      modelSearchKeyword: '',
      modelIndex: null,
      isOtherBrand,
      isOtherModel: false,
      customModelInput: ''
    });
    console.log('选择品牌：', brand.name, '是否为其他品牌：', isOtherBrand);
  },

  // 型号选择变化
  bindModelChange(e) {
    const index = parseInt(e.detail.value);
    const model = this.data.filteredModels[index];
    const isOtherModel = model.name === '其他';

    this.setData({
      modelIndex: index,
      'form.drone_model': isOtherModel ? '' : model.name,
      modelSearchKeyword: isOtherModel ? '' : model.name,
      isOtherModel,
      customModelInput: ''
    });
    console.log('选择型号：', model.name, '是否为其他型号：', isOtherModel);
  },

  // 型号搜索
  onModelSearch(e) {
    const keyword = e.detail.value;
    this.setData({ modelSearchKeyword: keyword });

    if (!keyword || !this.data.currentModels.length) {
      this.setData({ filteredModels: this.data.currentModels });
      return;
    }

    const filtered = this.data.currentModels.filter(model =>
      model.name.toLowerCase().includes(keyword.toLowerCase())
    );
    this.setData({ filteredModels });
  },

  // 平台分类变化
  bindPlatformChange(e) {
    const index = parseInt(e.detail.value);
    const platform = this.data.platforms[index];
    this.setData({ platformIndex: index, 'form.platform_type': platform });
    console.log('平台分类：', platform);
  },

  // 重量分类变化
  bindWeightChange(e) {
    const index = parseInt(e.detail.value);
    const weight = this.data.weightCategories[index];
    this.setData({ weightIndex: index, 'form.weight_category': weight.name });
    console.log('重量分类：', weight.name);
  },

  // 保险状态变化
  bindInsuranceChange(e) {
    const index = parseInt(e.detail.value);
    const insurance = this.data.insuranceStatus[index];
    this.setData({ insuranceIndex: index, 'form.insurance_status': insurance.name });
    console.log('保险状态：', insurance.name);
  },

  // 保险结束日期变化
  bindInsuranceEndDateChange(e) {
    this.setData({ 'form.insurance_end_date': e.detail.value });
    console.log('保险结束日期：', e.detail.value);
  },

  // 用途分类变化
  bindPurposeChange(e) {
    const index = parseInt(e.detail.value);
    const purpose = this.data.purposeCategories[index];
    this.setData({ purposeIndex: index, 'form.use_purpose': purpose.name });
    console.log('使用用途：', purpose.name);
  },

  // UOM状态变化
  bindUomStatusChange(e) {
    const index = parseInt(e.detail.value);
    const uomStatus = this.data.uomStatusList[index];
    this.setData({ uomStatusIndex: index, 'form.uom_status': uomStatus });
    console.log('UOM状态：', uomStatus);
  },

  onInputChange(e) {
    let field = e.currentTarget.dataset.field
    let val = e.detail.value
    this.setData({ ['form.' + field]: val })
    console.log("字段["+field+"]更新为：",val)
  },

  // 自定义型号输入
  onCustomModelInput(e) {
    const val = e.detail.value;
    this.setData({
      customModelInput: val
    });
    console.log('自定义型号：', val);
  },

  bindTownChange(e) {
    const i = parseInt(e.detail.value)
    console.log('选择的乡镇索引：', i, typeof i)
    console.log('乡镇列表：', this.data.townList)

    const selectedTown = this.data.townList[i]
    console.log('选中的乡镇对象：', selectedTown)

    if (selectedTown) {
      this.setData({
        townIndex: i,
        'form.town': selectedTown.town_name,
        'form.town_id': selectedTown.id
      }, () => {
        console.log('setData 回调 - form.town:', this.data.form.town)
      })
    } else {
      console.error('乡镇对象不存在，索引：', i, '数组长度：', this.data.townList.length)
    }
  },

  bindUseChange(e) {
    let i = e.detail.value
    this.setData({
      useIndex: i,
      'form.use_purpose': this.data.useList[i]
    })
  },

  chooseImage(e) {
    let type = e.currentTarget.dataset.type
    wx.chooseImage({
      count: 1,
      success: (res) => {
        let tempFilePath = res.tempFilePaths[0]
        console.log('选择的图片路径：', tempFilePath)

        wx.showLoading({ title: '上传中...' })

        // 直接上传到云存储
        const cloudPath = `drone/${type}_${Date.now()}.jpg`
        wx.cloud.uploadFile({
          cloudPath: cloudPath,
          filePath: tempFilePath,
          success: (uploadRes) => {
            console.log('图片保存成功：', uploadRes.fileID)
            wx.hideLoading()
            setTimeout(() => {
              if(type=='drone') this.setData({'form.drone_img_url': uploadRes.fileID})
              if(type=='snImg') this.setData({'form.drone_sn_img_url': uploadRes.fileID})
              if(type=='uomScreenshot') this.setData({'form.uom_screenshot_url': uploadRes.fileID})
            }, 100)
            wx.showToast({
              title: '图片上传成功',
              icon: 'success'
            })
          },
          fail: (err) => {
            console.error('图片上传失败：', err)
            wx.hideLoading()
            wx.showToast({
              title: '图片上传失败',
              icon: 'none'
            })
          }
        })
      }
    })
  },

  deleteImage(e) {
    let t = e.currentTarget.dataset.type
    if(t=='drone') this.setData({'form.drone_img_url':''})
    if(t=='snImg') this.setData({'form.drone_sn_img_url':''})
    if(t=='uomScreenshot') this.setData({'form.uom_screenshot_url':''})
  },

  // ==============================================
  // 表单校验
  // ==============================================
  validateForm() {
    let f = this.data.form
    console.log("校验时表单数据：", f)

    // 根据类别判断
    const isPersonal = f.owner_type === '个人所有'

    if (isPersonal) {
      // 个人必填项 - 不再检查身份证号
      if (!f.name) { wx.showToast({ title: '请输入姓名', icon: 'none' }); return false }
    } else {
      // 单位必填项 - 不再检查负责人身份证号
      if (!f.name) { wx.showToast({ title: '请输入单位名称', icon: 'none' }); return false }
      if (!f.contact_name) { wx.showToast({ title: '请输入负责人姓名', icon: 'none' }); return false }
    }

    // 通用必填项 - 所有字段都必填
    if (!f.phone) { wx.showToast({ title: '请输入联系电话', icon: 'none' }); return false }
    if (!f.town) { wx.showToast({ title: '请选择乡镇/街道', icon: 'none' }); return false }
    if (!f.sn) { wx.showToast({ title: '请输入无人机SN码', icon: 'none' }); return false }
    if (!f.flight_controller_sn) { wx.showToast({ title: '请输入飞控序列号', icon: 'none' }); return false }
    if (!f.uom_id) { wx.showToast({ title: '请输入UOM实名登记标识', icon: 'none' }); return false }
    if (!f.uom_status) { wx.showToast({ title: '请选择UOM登记状态', icon: 'none' }); return false }
    if (!f.use_purpose) { wx.showToast({ title: '请选择使用用途', icon: 'none' }); return false }
    if (!f.address) { wx.showToast({ title: '请输入详细地址', icon: 'none' }); return false }
    if (!f.drone_brand) { wx.showToast({ title: '请选择无人机品牌', icon: 'none' }); return false }
    // 检查型号：如果不是"其他"，必须有选择的型号；如果是"其他"，必须手动输入
    if (!this.data.isOtherModel && !f.drone_model) {
      wx.showToast({ title: '请选择无人机型号', icon: 'none' }); return false;
    }
    if (this.data.isOtherModel && !this.data.customModelInput) {
      wx.showToast({ title: '请输入自定义型号', icon: 'none' }); return false;
    }
    if (!f.platform_type) { wx.showToast({ title: '请选择平台分类', icon: 'none' }); return false }
    if (!f.weight_category) { wx.showToast({ title: '请输入空机重量', icon: 'none' }); return false }
    if (!f.insurance_status) { wx.showToast({ title: '请选择购买保险状态', icon: 'none' }); return false }

    // 如果购买了保险，必须填写保险结束日期
    if (f.insurance_status === '已购买' && !f.insurance_end_date) {
      wx.showToast({ title: '请填写保险结束日期', icon: 'none' });
      return false;
    }

    // 图片上传验证 - 不需要身份证照片
    if (!f.drone_img_url) { wx.showToast({ title: '请上传无人机整机照片', icon: 'none' }); return false }
    if (!f.drone_sn_img_url) { wx.showToast({ title: '请上传无人机SN码实拍照', icon: 'none' }); return false }
    if (!f.uom_screenshot_url) { wx.showToast({ title: '请上传UOM登记截图', icon: 'none' }); return false }

    // 全部通过，直接返回true
    return true
  },

  // ==============================================
  // 提交函数，直接提交，不拦你！
  // ==============================================
  submitForm() {
    // 1. 表单校验
    if (!this.validateForm()) {
      return;
    }

    // 2. 防止重复提交
    if (this.data.isSubmitting) return;
    this.setData({ isSubmitting: true });

    // 3. 获取用户信息
    const userInfo = wx.getStorageSync('userInfo');
    if (!userInfo || !userInfo.userId) {
      this.setData({ isSubmitting: false });
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }

    // 4. 添加用户ID到表单数据
      const submitData = {
        ...this.data.form,
        user_id: userInfo.userId
      };

      // 如果是编辑模式，添加ID
      if (this.data.editId) {
        submitData.id = this.data.editId;
      }

      // 如果选择了"其他",使用自定义型号
      if (this.data.isOtherModel) {
        submitData.drone_model = this.data.customModelInput;
      }

      // 5. 提交无人机登记
      cloudFunc.submitDrone(submitData).then(res => {
        if (res.code === 0) {
          // 清除草稿
          wx.removeStorageSync('droneRegistrationDraft');
          // 提交成功后请求订阅消息授权（接收审批结果通知）
          wx.requestSubscribeMessage({
            tmplIds: ['E8wdD0Bqs8oEJzmKW1dNv_7FRdMCeFqC'],
            complete: () => {
              wx.showToast({ title: '登记成功,请等待审批!', icon: 'success' });
              setTimeout(() => {
                wx.switchTab({ url: '/pages/index/index' });
              }, 1500);
            }
          });
        } else {
          this.setData({ isSubmitting: false });
          wx.showToast({ title: res.msg || '提交失败', icon: 'none' });
        }
      }).catch(err => {
        this.setData({ isSubmitting: false });
        console.error('提交失败:', err);
        wx.showToast({ title: '提交失败,请重试', icon: 'none' });
      });
  }
})