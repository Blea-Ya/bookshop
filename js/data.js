/**
 * 书循环 BookLoop · 演示数据层
 * ---------------------------------------------------------------------------
 * 首页 Demo 使用的在售教材、学院树与成交数据都在这里，由 JS 数组 / 对象组织。
 * 结构对齐题目要求：
 *   colleges：学院 → 专业 → 年级 → 课程 四级树（后续筛选页 / 发布页复用）
 *   books   ：在售、已成交的书籍条目（后续列表页 / 详情页 / 个人中心复用）
 *
 * 说明：书名、作者、价格为课程演示用的离线样例数据，不依赖任何接口或外网图片。
 */
(function (global) {
  'use strict';

  /* ------------------------------------------------------------------------
     枚举：成色等级、书籍分类
     ------------------------------------------------------------------------ */
  var CONDITIONS = {
    new: { label: '全新', rank: 5 },
    nine: { label: '九成新', rank: 4 },
    eight: { label: '八成新', rank: 3 },
    seven: { label: '七成新', rank: 2 },
    six: { label: '六成新及以下', rank: 1 }
  };

  var CATEGORIES = {
    textbook: { label: '教材教辅' },
    exam: { label: '考研资料' },
    reading: { label: '课外读物' }
  };

  /* ------------------------------------------------------------------------
     四级联动数据：学院 → 专业 → 年级 → 课程
     ------------------------------------------------------------------------ */
  var colleges = [
    {
      id: 'cs',
      name: '计算机学院',
      glyph: '计',
      majors: [
        {
          id: 'se',
          name: '软件工程',
          grades: [
            {
              id: 'y1',
              name: '大一',
              courses: [
                { id: 'adv-math-1', name: '高等数学（上）' },
                { id: 'linear-algebra', name: '线性代数' },
                { id: 'c-programming', name: 'C语言程序设计' }
              ]
            },
            {
              id: 'y2',
              name: '大二',
              courses: [
                { id: 'data-structures', name: '数据结构' },
                { id: 'computer-org', name: '计算机组成原理' }
              ]
            },
            {
              id: 'y3',
              name: '大三',
              courses: [
                { id: 'operating-systems', name: '操作系统' },
                { id: 'computer-networks', name: '计算机网络' },
                { id: 'database-systems', name: '数据库系统' }
              ]
            }
          ]
        },
        {
          id: 'cs-tech',
          name: '计算机科学与技术',
          grades: [
            {
              id: 'y1',
              name: '大一',
              courses: [
                { id: 'adv-math-1', name: '高等数学（上）' },
                { id: 'linear-algebra', name: '线性代数' },
                { id: 'c-programming', name: 'C语言程序设计' }
              ]
            },
            {
              id: 'y2',
              name: '大二',
              courses: [
                { id: 'data-structures', name: '数据结构' },
                { id: 'computer-org', name: '计算机组成原理' },
                { id: 'discrete-math', name: '离散数学' }
              ]
            },
            {
              id: 'y3',
              name: '大三',
              courses: [
                { id: 'operating-systems', name: '操作系统' },
                { id: 'computer-networks', name: '计算机网络' },
                { id: 'database-systems', name: '数据库系统' },
                { id: 'postgraduate-cs', name: '考研计算机408' }
              ]
            }
          ]
        }
      ]
    },
    {
      id: 'sem',
      name: '经济管理学院',
      glyph: '经',
      majors: [
        {
          id: 'accounting',
          name: '会计学',
          grades: [
            {
              id: 'y1',
              name: '大一',
              courses: [
                { id: 'linear-algebra', name: '线性代数' },
                { id: 'micro-economics', name: '微观经济学' },
                { id: 'basic-accounting', name: '基础会计学' }
              ]
            },
            {
              id: 'y2',
              name: '大二',
              courses: [
                { id: 'intermediate-accounting', name: '中级财务会计' },
                { id: 'statistics', name: '统计学' },
                { id: 'management', name: '管理学原理' }
              ]
            },
            {
              id: 'y3',
              name: '大三',
              courses: [
                { id: 'cost-accounting', name: '成本会计' },
                { id: 'auditing', name: '审计学' }
              ]
            }
          ]
        },
        {
          id: 'finance',
          name: '金融学',
          grades: [
            {
              id: 'y1',
              name: '大一',
              courses: [
                { id: 'micro-economics', name: '微观经济学' },
                { id: 'linear-algebra', name: '线性代数' }
              ]
            },
            {
              id: 'y2',
              name: '大二',
              courses: [
                { id: 'statistics', name: '统计学' },
                { id: 'corporate-finance', name: '公司金融' },
                { id: 'monetary-banking', name: '货币银行学' }
              ]
            },
            {
              id: 'y3',
              name: '大三',
              courses: [
                { id: 'investments', name: '投资学' }
              ]
            }
          ]
        }
      ]
    },
    {
      id: 'fl',
      name: '外国语学院',
      glyph: '外',
      majors: [
        {
          id: 'english',
          name: '英语',
          grades: [
            {
              id: 'y1',
              name: '大一',
              courses: [
                { id: 'comprehensive-english-1', name: '综合英语（一）' },
                { id: 'english-grammar', name: '英语语法' },
                { id: 'english-listening', name: '英语听力' }
              ]
            },
            {
              id: 'y2',
              name: '大二',
              courses: [
                { id: 'comprehensive-english-3', name: '综合英语（三）' },
                { id: 'translation-basics', name: '英汉翻译基础' },
                { id: 'british-american-literature', name: '英美文学' }
              ]
            },
            {
              id: 'y3',
              name: '大三',
              courses: [
                { id: 'interpreting', name: '口译' },
                { id: 'linguistics', name: '语言学概论' },
                { id: 'postgraduate-english', name: '考研英语' }
              ]
            }
          ]
        },
        {
          id: 'japanese',
          name: '日语',
          grades: [
            {
              id: 'y1',
              name: '大一',
              courses: [
                { id: 'basic-japanese-1', name: '基础日语（一）' },
                { id: 'japanese-phonetics', name: '日语语音' }
              ]
            },
            {
              id: 'y2',
              name: '大二',
              courses: [
                { id: 'basic-japanese-2', name: '基础日语（二）' },
                { id: 'japanese-grammar', name: '日语语法' },
                { id: 'japanese-listening', name: '日语听力' }
              ]
            }
          ]
        }
      ]
    },
    {
      id: 'math',
      name: '数学与统计学院',
      glyph: '数',
      majors: [
        {
          id: 'applied-math',
          name: '数学与应用数学',
          grades: [
            {
              id: 'y1',
              name: '大一',
              courses: [
                { id: 'mathematical-analysis-1', name: '数学分析（一）' },
                { id: 'advanced-algebra', name: '高等代数' },
                { id: 'analytic-geometry', name: '解析几何' }
              ]
            },
            {
              id: 'y2',
              name: '大二',
              courses: [
                { id: 'mathematical-analysis-3', name: '数学分析（三）' },
                { id: 'probability-theory', name: '概率论' },
                { id: 'ordinary-differential-equations', name: '常微分方程' }
              ]
            },
            {
              id: 'y3',
              name: '大三',
              courses: [
                { id: 'complex-analysis', name: '复变函数' },
                { id: 'numerical-analysis', name: '数值分析' },
                { id: 'postgraduate-math', name: '考研数学' }
              ]
            }
          ]
        },
        {
          id: 'applied-stat',
          name: '应用统计学',
          grades: [
            {
              id: 'y1',
              name: '大一',
              courses: [
                { id: 'mathematical-analysis-1', name: '数学分析（一）' },
                { id: 'advanced-algebra', name: '高等代数' },
                { id: 'analytic-geometry', name: '解析几何' }
              ]
            },
            {
              id: 'y2',
              name: '大二',
              courses: [
                { id: 'probability-theory', name: '概率论' },
                { id: 'mathematical-statistics', name: '数理统计' },
                { id: 'regression-analysis', name: '回归分析' }
              ]
            },
            {
              id: 'y3',
              name: '大三',
              courses: [
                { id: 'multivariate-statistics', name: '多元统计分析' },
                { id: 'postgraduate-math', name: '考研数学' }
              ]
            }
          ]
        }
      ]
    },
    {
      id: 'lc',
      name: '文学与传媒学院',
      glyph: '文',
      majors: [
        {
          id: 'chinese',
          name: '汉语言文学',
          grades: [
            {
              id: 'y1',
              name: '大一',
              courses: [
                { id: 'modern-chinese', name: '现代汉语' },
                { id: 'ancient-chinese', name: '古代汉语' },
                { id: 'modern-literature', name: '中国现代文学三十年' },
                { id: 'classic-reading', name: '文学经典阅读' }
              ]
            },
            {
              id: 'y2',
              name: '大二',
              courses: [
                { id: 'contemporary-literature', name: '中国当代文学' },
                { id: 'classical-literature', name: '中国古代文学' },
                { id: 'foreign-literature', name: '外国文学' },
                { id: 'classic-reading', name: '文学经典阅读' }
              ]
            },
            {
              id: 'y3',
              name: '大三',
              courses: [
                { id: 'literary-theory', name: '文学理论' },
                { id: 'postgraduate-politics', name: '考研政治' }
              ]
            }
          ]
        },
        {
          id: 'journalism',
          name: '新闻学',
          grades: [
            {
              id: 'y1',
              name: '大一',
              courses: [
                { id: 'journalism-intro', name: '新闻学概论' },
                { id: 'communication-intro', name: '传播学概论' },
                { id: 'classic-reading', name: '文学经典阅读' }
              ]
            },
            {
              id: 'y2',
              name: '大二',
              courses: [
                { id: 'news-interview', name: '新闻采访与写作' },
                { id: 'media-research', name: '传播研究方法' },
                { id: 'classic-reading', name: '文学经典阅读' }
              ]
            }
          ]
        }
      ]
    },
    {
      id: 'ee',
      name: '电子信息学院',
      glyph: '电',
      majors: [
        {
          id: 'electronic-info',
          name: '电子信息工程',
          grades: [
            {
              id: 'y1',
              name: '大一',
              courses: [
                { id: 'adv-math-1', name: '高等数学（上）' },
                { id: 'circuit-analysis', name: '电路分析基础' },
                { id: 'university-physics', name: '大学物理' }
              ]
            },
            {
              id: 'y2',
              name: '大二',
              courses: [
                { id: 'analog-electronics', name: '模拟电子技术基础' },
                { id: 'digital-electronics', name: '数字电子技术基础' },
                { id: 'signals-systems', name: '信号与系统' }
              ]
            },
            {
              id: 'y3',
              name: '大三',
              courses: [
                { id: 'communication-principles', name: '通信原理' },
                { id: 'digital-signal-processing', name: '数字信号处理' },
                { id: 'embedded-systems', name: '嵌入式系统' }
              ]
            }
          ]
        },
        {
          id: 'electronic-science',
          name: '电子科学与技术',
          grades: [
            {
              id: 'y1',
              name: '大一',
              courses: [
                { id: 'adv-math-1', name: '高等数学（上）' },
                { id: 'circuit-analysis', name: '电路分析基础' },
                { id: 'university-physics', name: '大学物理' }
              ]
            },
            {
              id: 'y2',
              name: '大二',
              courses: [
                { id: 'analog-electronics', name: '模拟电子技术基础' },
                { id: 'digital-electronics', name: '数字电子技术基础' },
                { id: 'semiconductor-physics', name: '半导体物理' }
              ]
            },
            {
              id: 'y3',
              name: '大三',
              courses: [
                { id: 'electromagnetic-fields', name: '电磁场与电磁波' },
                { id: 'microelectronics', name: '微电子技术' },
                { id: 'optoelectronics', name: '光电子技术' }
              ]
            }
          ]
        }
      ]
    }
  ];

  /* ------------------------------------------------------------------------
     书籍条目
     在售 36 本（教材教辅 24、考研资料 6、课外读物 6）+ 已成交 8 本。
     price = 售价，originalPrice = 原价；折扣由脚本按 price / originalPrice 计算。
     ------------------------------------------------------------------------ */
  var rawBooks = [
    /* ---- 教材教辅 ---- */
    { id: 'b001', title: '数据结构（C语言版）', author: '严蔚敏、吴伟民', collegeId: 'cs', majorId: 'se', gradeId: 'y2', courseId: 'data-structures', category: 'textbook', condition: 'nine', originalPrice: 45, price: 18.5, status: 'on-sale', listedAt: '2026-12-28T09:30:00+08:00', recommended: true, recommendRank: 1, glyph: '数' },
    { id: 'b002', title: '高等数学（第七版）上册', author: '同济大学数学系', collegeId: 'ee', majorId: 'electronic-info', gradeId: 'y1', courseId: 'adv-math-1', category: 'textbook', condition: 'eight', originalPrice: 49.8, price: 22, status: 'on-sale', listedAt: '2026-12-27T15:10:00+08:00', recommended: true, recommendRank: 4, glyph: '高' },
    { id: 'b003', title: '线性代数（第六版）', author: '同济大学数学系', collegeId: 'sem', majorId: 'accounting', gradeId: 'y1', courseId: 'linear-algebra', category: 'textbook', condition: 'eight', originalPrice: 32, price: 12.8, status: 'on-sale', listedAt: '2026-12-26T11:20:00+08:00', glyph: '线' },
    { id: 'b004', title: 'C程序设计（第五版）', author: '谭浩强', collegeId: 'cs', majorId: 'se', gradeId: 'y1', courseId: 'c-programming', category: 'textbook', condition: 'six', originalPrice: 42, price: 9.9, status: 'on-sale', listedAt: '2026-12-22T18:05:00+08:00', glyph: 'C' },
    { id: 'b005', title: '计算机组成原理（第2版）', author: '唐朔飞', collegeId: 'cs', majorId: 'cs-tech', gradeId: 'y2', courseId: 'computer-org', category: 'textbook', condition: 'nine', originalPrice: 58, price: 26, status: 'on-sale', listedAt: '2026-12-24T10:00:00+08:00', glyph: '组' },
    { id: 'b006', title: '操作系统概念（原书第9版）', author: '西尔伯查茨 等', collegeId: 'cs', majorId: 'se', gradeId: 'y3', courseId: 'operating-systems', category: 'textbook', condition: 'eight', originalPrice: 99, price: 38, status: 'on-sale', listedAt: '2026-12-23T16:45:00+08:00', glyph: '操' },
    { id: 'b007', title: '计算机网络（第8版）', author: '谢希仁', collegeId: 'cs', majorId: 'cs-tech', gradeId: 'y3', courseId: 'computer-networks', category: 'textbook', condition: 'seven', originalPrice: 59, price: 18.5, status: 'on-sale', listedAt: '2026-12-25T13:15:00+08:00', glyph: '网' },
    { id: 'b008', title: '数据库系统概论（第5版）', author: '王珊、萨师煊', collegeId: 'cs', majorId: 'se', gradeId: 'y3', courseId: 'database-systems', category: 'textbook', condition: 'eight', originalPrice: 45.8, price: 17, status: 'on-sale', listedAt: '2026-12-21T09:00:00+08:00', glyph: '库' },
    { id: 'b009', title: '微观经济学（第九版）', author: '罗伯特·S.平狄克、丹尼尔·L.鲁宾费尔德', collegeId: 'sem', majorId: 'finance', gradeId: 'y1', courseId: 'micro-economics', category: 'textbook', condition: 'nine', originalPrice: 68, price: 28, status: 'on-sale', listedAt: '2026-12-27T20:20:00+08:00', glyph: '微' },
    { id: 'b010', title: '基础会计（第7版）', author: '陈国辉、迟旭升', collegeId: 'sem', majorId: 'accounting', gradeId: 'y1', courseId: 'basic-accounting', category: 'textbook', condition: 'six', originalPrice: 42, price: 11.5, status: 'on-sale', listedAt: '2026-12-20T14:30:00+08:00', glyph: '会' },
    { id: 'b011', title: '中级财务会计（第6版）', author: '刘永泽、陈立军', collegeId: 'sem', majorId: 'accounting', gradeId: 'y2', courseId: 'intermediate-accounting', category: 'textbook', condition: 'nine', originalPrice: 58, price: 23, status: 'on-sale', listedAt: '2026-12-24T11:40:00+08:00', glyph: '财' },
    { id: 'b012', title: '统计学（第8版）', author: '贾俊平、何晓群、金勇进', collegeId: 'sem', majorId: 'finance', gradeId: 'y2', courseId: 'statistics', category: 'textbook', condition: 'eight', originalPrice: 52, price: 20, status: 'on-sale', listedAt: '2026-12-23T09:25:00+08:00', glyph: '统' },
    { id: 'b013', title: '综合英语教程（第三版）1', author: '邹为诚', collegeId: 'fl', majorId: 'english', gradeId: 'y1', courseId: 'comprehensive-english-1', category: 'textbook', condition: 'nine', originalPrice: 56, price: 25, status: 'on-sale', listedAt: '2026-12-26T19:00:00+08:00', glyph: '英' },
    { id: 'b014', title: '新经典日本语基础教程（第一册）', author: '贺静彬 主编', collegeId: 'fl', majorId: 'japanese', gradeId: 'y1', courseId: 'basic-japanese-1', category: 'textbook', condition: 'eight', originalPrice: 46, price: 19, status: 'on-sale', listedAt: '2026-12-22T10:15:00+08:00', glyph: '日' },
    { id: 'b015', title: '数学分析（第四版）上册', author: '华东师范大学数学科学学院', collegeId: 'math', majorId: 'applied-math', gradeId: 'y1', courseId: 'mathematical-analysis-1', category: 'textbook', condition: 'nine', originalPrice: 62, price: 26, status: 'on-sale', listedAt: '2026-12-27T08:50:00+08:00', glyph: '析' },
    { id: 'b016', title: '高等代数（第五版）', author: '北京大学数学系前代数小组', collegeId: 'math', majorId: 'applied-math', gradeId: 'y1', courseId: 'advanced-algebra', category: 'textbook', condition: 'eight', originalPrice: 42, price: 17, status: 'on-sale', listedAt: '2026-12-21T15:35:00+08:00', glyph: '代' },
    { id: 'b017', title: '电路分析基础（第5版）', author: '李瀚荪', collegeId: 'ee', majorId: 'electronic-info', gradeId: 'y1', courseId: 'circuit-analysis', category: 'textbook', condition: 'nine', originalPrice: 68, price: 29, status: 'on-sale', listedAt: '2026-12-25T17:05:00+08:00', glyph: '路' },
    { id: 'b018', title: '模拟电子技术基础（第5版）', author: '童诗白、华成英', collegeId: 'ee', majorId: 'electronic-science', gradeId: 'y2', courseId: 'analog-electronics', category: 'textbook', condition: 'seven', originalPrice: 66, price: 27, status: 'on-sale', listedAt: '2026-12-20T09:45:00+08:00', glyph: '模' },
    { id: 'b019', title: '中国现代文学三十年（修订本）', author: '钱理群、温儒敏、吴福辉', collegeId: 'lc', majorId: 'chinese', gradeId: 'y1', courseId: 'modern-literature', category: 'textbook', condition: 'nine', originalPrice: 55, price: 23, status: 'on-sale', listedAt: '2026-12-26T16:20:00+08:00', glyph: '文' },
    { id: 'b020', title: '传播学概论（第二版）', author: '孙庚', collegeId: 'lc', majorId: 'journalism', gradeId: 'y1', courseId: 'communication-intro', category: 'textbook', condition: 'eight', originalPrice: 49, price: 19.5, status: 'on-sale', listedAt: '2026-12-23T14:10:00+08:00', glyph: '传' },
    { id: 'b021', title: '信号与系统（第三版）上册', author: '郑君里、应启珩、杨为理', collegeId: 'ee', majorId: 'electronic-info', gradeId: 'y2', courseId: 'signals-systems', category: 'textbook', condition: 'nine', originalPrice: 58, price: 24, status: 'on-sale', listedAt: '2026-12-24T15:55:00+08:00', glyph: '信' },
    { id: 'b022', title: '概率论与数理统计（第四版）', author: '盛骤、谢式千、潘承毅', collegeId: 'math', majorId: 'applied-stat', gradeId: 'y2', courseId: 'probability-theory', category: 'textbook', condition: 'seven', originalPrice: 39.8, price: 15, status: 'on-sale', listedAt: '2026-12-21T20:30:00+08:00', glyph: '概' },
    { id: 'b023', title: '古代汉语（校订重排本）第一册', author: '王力', collegeId: 'lc', majorId: 'chinese', gradeId: 'y1', courseId: 'ancient-chinese', category: 'textbook', condition: 'eight', originalPrice: 45, price: 18, status: 'on-sale', listedAt: '2026-12-25T10:10:00+08:00', glyph: '古' },
    { id: 'b024', title: '英语语法新思维（初级）', author: '张满胜', collegeId: 'fl', majorId: 'english', gradeId: 'y1', courseId: 'english-grammar', category: 'textbook', condition: 'nine', originalPrice: 48, price: 18, status: 'on-sale', listedAt: '2026-12-24T09:20:00+08:00', glyph: '语' },

    /* ---- 考研资料 ---- */
    { id: 'b025', title: '考研英语一历年真题（2026版）', author: '考研英语命题研究组', collegeId: 'fl', majorId: 'english', gradeId: 'y3', courseId: 'postgraduate-english', category: 'exam', condition: 'nine', originalPrice: 59.8, price: 24.8, status: 'on-sale', listedAt: '2026-12-28T20:10:00+08:00', recommended: true, recommendRank: 2, glyph: '英' },
    { id: 'b026', title: '考研数学复习全书·基础篇', author: '李永乐、王式安 等', collegeId: 'math', majorId: 'applied-stat', gradeId: 'y3', courseId: 'postgraduate-math', category: 'exam', condition: 'eight', originalPrice: 89, price: 34, status: 'on-sale', listedAt: '2026-12-27T19:45:00+08:00', recommended: true, recommendRank: 5, glyph: '研' },
    { id: 'b027', title: '考研政治核心考案', author: '徐涛', collegeId: 'lc', majorId: 'chinese', gradeId: 'y3', courseId: 'postgraduate-politics', category: 'exam', condition: 'nine', originalPrice: 69, price: 28, status: 'on-sale', listedAt: '2026-12-26T08:30:00+08:00', glyph: '政' },
    { id: 'b028', title: '考研英语二·阅读80篇', author: '蒋军虎', collegeId: 'fl', majorId: 'english', gradeId: 'y3', courseId: 'postgraduate-english', category: 'exam', condition: 'eight', originalPrice: 62, price: 24, status: 'on-sale', listedAt: '2026-12-23T19:15:00+08:00', glyph: '阅' },
    { id: 'b029', title: '考研数学线性代数辅导讲义', author: '李永乐', collegeId: 'math', majorId: 'applied-math', gradeId: 'y3', courseId: 'postgraduate-math', category: 'exam', condition: 'seven', originalPrice: 52, price: 19, status: 'on-sale', listedAt: '2026-12-22T13:40:00+08:00', glyph: '考' },
    { id: 'b030', title: '计算机专业基础综合（408）复习指导', author: '王道论坛组 编', collegeId: 'cs', majorId: 'cs-tech', gradeId: 'y3', courseId: 'postgraduate-cs', category: 'exam', condition: 'eight', originalPrice: 88, price: 35, status: 'on-sale', listedAt: '2026-12-27T22:05:00+08:00', glyph: '408' },

    /* ---- 课外读物 ---- */
    { id: 'b031', title: '活着', author: '余华', collegeId: 'lc', majorId: 'chinese', gradeId: 'y1', courseId: 'classic-reading', category: 'reading', condition: 'seven', originalPrice: 45, price: 15.8, status: 'on-sale', listedAt: '2026-12-28T12:00:00+08:00', recommended: true, recommendRank: 3, glyph: '活' },
    { id: 'b032', title: '平凡的世界（全三册）', author: '路遥', collegeId: 'lc', majorId: 'chinese', gradeId: 'y2', courseId: 'classic-reading', category: 'reading', condition: 'eight', originalPrice: 108, price: 42, status: 'on-sale', listedAt: '2026-12-26T21:10:00+08:00', glyph: '平' },
    { id: 'b033', title: '人类简史：从动物到上帝', author: '尤瓦尔·赫拉利', collegeId: 'lc', majorId: 'journalism', gradeId: 'y1', courseId: 'classic-reading', category: 'reading', condition: 'nine', originalPrice: 68, price: 26, status: 'on-sale', listedAt: '2026-12-25T18:40:00+08:00', glyph: '史' },
    { id: 'b034', title: '三体全集', author: '刘慈欣', collegeId: 'lc', majorId: 'journalism', gradeId: 'y2', courseId: 'classic-reading', category: 'reading', condition: 'new', originalPrice: 93, price: 53, status: 'on-sale', listedAt: '2026-12-28T16:50:00+08:00', recommended: true, recommendRank: 6, glyph: '三' },
    { id: 'b035', title: '围城', author: '钱锺书', collegeId: 'lc', majorId: 'chinese', gradeId: 'y2', courseId: 'classic-reading', category: 'reading', condition: 'six', originalPrice: 39, price: 11.9, status: 'on-sale', listedAt: '2026-12-20T21:35:00+08:00', glyph: '围' },
    { id: 'b036', title: '你当像鸟飞往你的山', author: '塔拉·韦斯特弗', collegeId: 'lc', majorId: 'journalism', gradeId: 'y1', courseId: 'classic-reading', category: 'reading', condition: 'nine', originalPrice: 59, price: 22, status: 'on-sale', listedAt: '2026-12-24T17:25:00+08:00', glyph: '飞' },

    /* ---- 已成交（用于首页“成交数量”统计，也供后续个人中心 / 成交记录复用） ---- */
    { id: 'b037', title: 'C语言程序设计（第五版）', author: '谭浩强', collegeId: 'cs', majorId: 'se', gradeId: 'y1', courseId: 'c-programming', category: 'textbook', condition: 'eight', originalPrice: 42, price: 16, status: 'sold', listedAt: '2026-12-12T10:00:00+08:00', soldAt: '2026-12-19T10:10:00+08:00', glyph: 'C' },
    { id: 'b038', title: '概率论与数理统计（第四版）', author: '盛骤、谢式千、潘承毅', collegeId: 'math', majorId: 'applied-math', gradeId: 'y2', courseId: 'probability-theory', category: 'textbook', condition: 'nine', originalPrice: 39.8, price: 16.5, status: 'sold', listedAt: '2026-12-14T11:00:00+08:00', soldAt: '2026-12-20T15:30:00+08:00', glyph: '概' },
    { id: 'b039', title: '英语语法新思维（中级）', author: '张满胜', collegeId: 'fl', majorId: 'english', gradeId: 'y1', courseId: 'english-grammar', category: 'textbook', condition: 'eight', originalPrice: 49, price: 17.5, status: 'sold', listedAt: '2026-12-13T09:20:00+08:00', soldAt: '2026-12-21T12:15:00+08:00', glyph: '语' },
    { id: 'b040', title: '微观经济学（第九版）', author: 'N.格里高利·曼昆', collegeId: 'sem', majorId: 'finance', gradeId: 'y1', courseId: 'micro-economics', category: 'textbook', condition: 'nine', originalPrice: 68, price: 30, status: 'sold', listedAt: '2026-12-15T18:00:00+08:00', soldAt: '2026-12-22T09:40:00+08:00', glyph: '微' },
    { id: 'b041', title: '电路分析基础（第5版）', author: '李瀚荪', collegeId: 'ee', majorId: 'electronic-info', gradeId: 'y1', courseId: 'circuit-analysis', category: 'textbook', condition: 'eight', originalPrice: 68, price: 31, status: 'sold', listedAt: '2026-12-11T16:30:00+08:00', soldAt: '2026-12-22T18:20:00+08:00', glyph: '路' },
    { id: 'b042', title: '中国现代文学三十年（修订本）', author: '钱理群、温儒敏、吴福辉', collegeId: 'lc', majorId: 'chinese', gradeId: 'y1', courseId: 'modern-literature', category: 'textbook', condition: 'nine', originalPrice: 55, price: 25, status: 'sold', listedAt: '2026-12-12T14:10:00+08:00', soldAt: '2026-12-23T11:00:00+08:00', glyph: '文' },
    { id: 'b043', title: '计算机组成原理（第2版）', author: '唐朔飞', collegeId: 'cs', majorId: 'cs-tech', gradeId: 'y2', courseId: 'computer-org', category: 'textbook', condition: 'eight', originalPrice: 58, price: 22, status: 'sold', listedAt: '2026-12-16T13:00:00+08:00', soldAt: '2026-12-24T19:05:00+08:00', glyph: '组' },
    { id: 'b044', title: '基础日语（第二版）第一册', author: '冷丽敏 等', collegeId: 'fl', majorId: 'japanese', gradeId: 'y1', courseId: 'basic-japanese-1', category: 'textbook', condition: 'nine', originalPrice: 46, price: 21, status: 'sold', listedAt: '2026-12-17T10:30:00+08:00', soldAt: '2026-12-25T14:50:00+08:00', glyph: '日' }
  ];

  /* ------------------------------------------------------------------------
     整理数据：把 id 解析成可读名称，并计算折扣 / 搜索文本
     ------------------------------------------------------------------------ */
  var collegeNameMap = {};
  var majorNameMap = {};
  var gradeNameMap = {};
  var courseNameMap = {};

  colleges.forEach(function (college) {
    collegeNameMap[college.id] = college.name;
    college.majors.forEach(function (major) {
      majorNameMap[major.id] = major.name;
      major.grades.forEach(function (grade) {
        gradeNameMap[grade.id] = grade.name;
        grade.courses.forEach(function (course) {
          courseNameMap[course.id] = course.name;
        });
      });
    });
  });

  /**
   * 折扣计算：售价 ÷ 原价 × 10 = 中文“几折”。
   * 例：18.5 / 45 × 10 = 4.11 → “4.1 折”。返回四舍五入到 1 位小数的折数与比例。
   */
  function calculateDiscount(price, originalPrice) {
    var rate = originalPrice > 0 ? price / originalPrice : 0;
    var zhe = rate * 10;
    var text = zhe.toFixed(1).replace(/\.0$/, '') + ' 折';
    return {
      rate: rate,
      percent: Math.round(rate * 100),
      zhe: zhe,
      text: text
    };
  }

  /**
   * 读取当前浏览器里用户上架的教材（由 js/store.js 的 createListing 写入）。
   * data.js 在 store.js 之前加载，所以这里只读取同一个 localStorage 键，并做结构校验。
   * 种子数据 44 本的卖家固定为 Blea；用户新上架的教材保留上架时的 sellerId / sellerName。
   */
  function readUserListings() {
    try {
      if (typeof global.localStorage === 'undefined') {
        return [];
      }
      var raw = global.localStorage.getItem('bookloop:v1:listings');
      var list = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(list)) {
        return [];
      }
      return list.filter(function (item) {
        return (
          item &&
          typeof item.id === 'string' &&
          item.id.indexOf('u') === 0 &&
          typeof item.title === 'string' &&
          item.title.trim().length > 0 &&
          typeof item.collegeId === 'string' &&
          typeof item.majorId === 'string' &&
          typeof item.gradeId === 'string' &&
          typeof item.courseId === 'string' &&
          typeof item.category === 'string' &&
          typeof item.condition === 'string' &&
          typeof item.sellerId === 'string' &&
          typeof item.sellerName === 'string' &&
          item.status === 'on-sale' &&
          isFinite(Number(item.price)) &&
          Number(item.price) > 0 &&
          isFinite(Number(item.originalPrice)) &&
          Number(item.originalPrice) > 0
        );
      });
    } catch (error) {
      return [];
    }
  }

  var userListings = readUserListings();
  var books = rawBooks.concat(userListings).map(function (book, index) {
    var discount = calculateDiscount(book.price, book.originalPrice);
    var condition = CONDITIONS[book.condition] || { label: book.condition, rank: 0 };
    var category = CATEGORIES[book.category] || { label: book.category };
    var collegeName = collegeNameMap[book.collegeId] || '';
    var majorName = majorNameMap[book.majorId] || '';
    var gradeName = gradeNameMap[book.gradeId] || '';
    var courseName = courseNameMap[book.courseId] || '';
    var searchText = [
      book.title,
      book.author,
      collegeName,
      majorName,
      gradeName,
      courseName,
      category.label
    ].join(' ').toLowerCase();

    return Object.assign({}, book, {
      coverTone: (index % 4) + 1,
      coverCode: 'BL·' + book.id.slice(1),
      conditionLabel: condition.label,
      conditionRank: condition.rank,
      categoryLabel: category.label,
      collegeName: collegeName,
      majorName: majorName,
      gradeName: gradeName,
      courseName: courseName,
      discountRate: discount.rate,
      discountPercent: discount.percent,
      discountText: discount.text,
      searchText: searchText,
      coverImage: book.coverImage || 'assets/covers/' + book.id + '.jpg',
      sellerId: book.sellerId || 'blea',
      sellerName: book.sellerName || 'Blea'
    });
  });

  var onSaleBooks = books.filter(function (book) {
    return book.status === 'on-sale';
  });
  var soldBooks = books.filter(function (book) {
    return book.status === 'sold';
  });

  // 在售数量按学院汇总，热门学院入口直接读取这份统计。
  var onSaleCountByCollege = {};
  onSaleBooks.forEach(function (book) {
    onSaleCountByCollege[book.collegeId] = (onSaleCountByCollege[book.collegeId] || 0) + 1;
  });

  global.BookLoopData = Object.freeze({
    CONDITIONS: CONDITIONS,
    CATEGORIES: CATEGORIES,
    colleges: colleges,
    books: books,
    onSaleBooks: onSaleBooks,
    soldBooks: soldBooks,
    onSaleCountByCollege: onSaleCountByCollege,
    calculateDiscount: calculateDiscount
  });
})(window);
