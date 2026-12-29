/**
 * 书循环 BookLoop · 首页交互
 * ---------------------------------------------------------------------------
 * 1. 从 js/data.js 渲染：在售卡片、学院入口、平台数据、账户区
 * 2. 首页内联筛选模块（替代原来的推荐 / 分类页签，不跳转）：
 *    - 关键词：顶部搜索、热门搜索、面板关键词，三处同步
 *    - 学院筛选（只保留学院；点击后在按钮下方展开列表供选择）
 *    - 课程类型、成色 可多选；价格区间支持快捷项和自定义最低价 / 最高价
 *    - 排序：综合推荐 / 价格升序 / 价格降序 / 上架时间最新 / 上架时间最早
 *    - 所有条件可任意组合；点「筛选」在首页内展开面板，结果即时更新
 *    - 生效条件以标签显示，可单独移除或一键清空；每页 6 本，分页浏览
 * 3. 顶栏登录状态与热门学院入口保持原行为；热门学院卡片点击也直接在当前页筛选
 * 4. 移动端顶栏折叠为汉堡菜单（真实可用）
 */
(function () {
  'use strict';

  var data = window.BookLoopData;
  var store = window.BookLoopStore;
  var cards = window.BookLoopCards;
  if (!data || !cards) {
    return;
  }

  /* ------------------------------------------------------------------------
     小工具
     ------------------------------------------------------------------------ */
  function $(selector, root) {
    return (root || document).querySelector(selector);
  }

  function $all(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  function escapeHTML(value) {
    return String(value === undefined || value === null ? '' : value).replace(
      /[&<>"']/g,
      function (character) {
        return {
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;'
        }[character];
      }
    );
  }

  function prefersReducedMotion() {
    return !!(
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  /* ------------------------------------------------------------------------
     首页筛选状态：所有条件可组合，默认综合推荐（推荐位优先，其余按时间）
     ------------------------------------------------------------------------ */
  var onSaleBooks = data.onSaleBooks;
  var soldBooks = data.soldBooks;
  var PAGE_SIZE = 6;
  var VALID_SORTS = ['default', 'price-asc', 'price-desc', 'time-desc', 'time-asc'];
  var PRICE_RANGES = {
    all: { min: null, max: null },
    under20: { min: null, max: 20 },
    '20-30': { min: 20, max: 30 },
    '30-40': { min: 30, max: 40 },
    over40: { min: 40, max: null }
  };
  var state = {
    q: '',
    collegeId: '',
    majorId: '',
    gradeId: '',
    courseId: '',
    categories: [],
    conditions: [],
    minPrice: null,
    maxPrice: null,
    priceRange: 'all',
    sort: 'default',
    page: 1
  };

  var collegeById = {};
  data.colleges.forEach(function (college) {
    collegeById[college.id] = college;
  });

  var elements = {
    header: $('#home-header'),
    menuToggle: $('#home-menu-toggle'),
    nav: $('#home-nav'),
    account: $('#home-account'),
    searchForm: $('#home-search'),
    searchInput: $('#home-search-input'),
    filterToggle: $('#home-filter-toggle'),
    filterPanel: $('#home-filter-panel'),
    filterCount: $('#home-filter-count'),
    filterReset: $('#home-filter-reset'),
    filterSearchForm: $('#home-filter-search-form'),
    filterKeyword: $('#home-filter-keyword'),
    collegeDropdown: $('#home-college-dropdown'),
    collegeTrigger: $('#home-college-trigger'),
    collegeValue: $('#home-college-value'),
    collegeList: $('#home-college-listbox'),
    majorSelect: $('#home-major-select'),
    gradeSelect: $('#home-grade-select'),
    courseSelect: $('#home-course-select'),
    categories: $('#home-filter-categories'),
    conditions: $('#home-filter-conditions'),
    minPrice: $('#home-filter-min-price'),
    maxPrice: $('#home-filter-max-price'),
    priceError: $('#home-filter-price-error'),
    pricePresets: $('#home-filter-price-presets'),
    sortSelect: $('#home-sort-select'),
    summary: $('#shelf-summary'),
    filters: $('#shelf-filters'),
    grid: $('#book-grid'),
    pagination: $('#shelf-pagination'),
    empty: $('#shelf-empty'),
    emptyClear: $('#shelf-empty-clear'),
    books: $('#books'),
    collegeGrid: $('#college-grid'),
    ctaAction: $('#home-cta-action'),
    ctaLabel: $('#home-cta-label'),
    toast: $('#toast')
  };

  var CLOSE_ICON =
    '<svg class="shelf-filter__close" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"></path></svg>';

  /* ------------------------------------------------------------------------
     Toast
     ------------------------------------------------------------------------ */
  var toastTimer = null;
  function showToast(message) {
    if (!elements.toast) {
      return;
    }
    elements.toast.textContent = message;
    elements.toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      elements.toast.classList.remove('is-visible');
    }, 2400);
  }

  /* ------------------------------------------------------------------------
     平台数据（由数组实时统计，不在 HTML 中写死）
     ------------------------------------------------------------------------ */
  function renderStats() {
    var stats = {
      'on-sale': onSaleBooks.length,
      sold: soldBooks.length,
      colleges: Object.keys(data.onSaleCountByCollege || {}).length
    };
    $all('[data-stat]').forEach(function (element) {
      var key = element.getAttribute('data-stat');
      element.textContent = stats[key] !== undefined ? String(stats[key]) : '0';
    });
  }

  /* ------------------------------------------------------------------------
     数据查询：学院
     ------------------------------------------------------------------------ */
  function getCollege(collegeId) {
    for (var i = 0; i < data.colleges.length; i += 1) {
      if (data.colleges[i].id === collegeId) {
        return data.colleges[i];
      }
    }
    return null;
  }

  function getMajor(collegeId, majorId) {
    var college = getCollege(collegeId);
    if (!college || !majorId) {
      return null;
    }
    for (var i = 0; i < college.majors.length; i += 1) {
      if (college.majors[i].id === majorId) {
        return college.majors[i];
      }
    }
    return null;
  }

  function getGrade(collegeId, majorId, gradeId) {
    var major = getMajor(collegeId, majorId);
    if (!major || !gradeId) {
      return null;
    }
    for (var i = 0; i < major.grades.length; i += 1) {
      if (major.grades[i].id === gradeId) {
        return major.grades[i];
      }
    }
    return null;
  }

  function getCourse(collegeId, majorId, gradeId, courseId) {
    var grade = getGrade(collegeId, majorId, gradeId);
    if (!grade || !courseId) {
      return null;
    }
    for (var i = 0; i < grade.courses.length; i += 1) {
      if (grade.courses[i].id === courseId) {
        return grade.courses[i];
      }
    }
    return null;
  }

  /* ------------------------------------------------------------------------
     筛选项渲染：课程类型 / 成色（数量实时统计）
     ------------------------------------------------------------------------ */
  function countBy(property) {
    var counts = {};
    onSaleBooks.forEach(function (book) {
      counts[book[property]] = (counts[book[property]] || 0) + 1;
    });
    return counts;
  }

  function renderFilterOptions() {
    var typeCounts = countBy('category');
    var conditionCounts = countBy('condition');
    var typeHtml = '';
    Object.keys(data.CATEGORIES).forEach(function (key) {
      typeHtml +=
        '<button class="filter-pill" type="button" data-filter-category="' + escapeHTML(key) + '" aria-pressed="false">' +
          escapeHTML(data.CATEGORIES[key].label) +
          '<span class="filter-pill__count" aria-label="' + (typeCounts[key] || 0) + ' 本">' + (typeCounts[key] || 0) + '</span>' +
        '</button>';
    });
    elements.categories.innerHTML = typeHtml;

    var conditionHtml = '';
    Object.keys(data.CONDITIONS).forEach(function (key) {
      conditionHtml +=
        '<button class="condition-tag filter-pill--condition" type="button" data-filter-condition="' + escapeHTML(key) + '" aria-pressed="false">' +
          escapeHTML(data.CONDITIONS[key].label) +
          '<span class="filter-pill__count" aria-label="' + (conditionCounts[key] || 0) + ' 本">' + (conditionCounts[key] || 0) + '</span>' +
        '</button>';
    });
    elements.conditions.innerHTML = conditionHtml;
  }

  var COLLEGE_CHECK_ICON =
    '<svg class="college-option__check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.2 4.2L19 6.8"></path></svg>';

  function getCollegeOptions() {
    return $all('[data-college-option]', elements.collegeList);
  }

  function populateCollegeOptions() {
    var items = [{ id: '', name: '全部学院' }].concat(data.colleges);
    elements.collegeList.innerHTML = items.map(function (college) {
      var id = college.id || 'all';
      return (
        '<button class="college-option" type="button" role="option" id="home-college-option-' + escapeHTML(id) + '" data-college-option="' + escapeHTML(college.id) + '" aria-selected="false" tabindex="-1">' +
          '<span class="college-option__name">' + escapeHTML(college.name) + '</span>' +
          COLLEGE_CHECK_ICON +
        '</button>'
      );
    }).join('');
    syncCollegeDropdown();
  }

  function syncCollegeDropdown() {
    var selected = getCollege(state.collegeId);
    if (elements.collegeValue) {
      elements.collegeValue.textContent = selected ? selected.name : '全部学院';
    }
    getCollegeOptions().forEach(function (option) {
      option.setAttribute('aria-selected', String((option.getAttribute('data-college-option') || '') === state.collegeId));
    });
  }

  function setCollegeDropdown(open, returnFocus) {
    if (!elements.collegeList || !elements.collegeTrigger) {
      return;
    }
    elements.collegeList.hidden = !open;
    elements.collegeTrigger.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      var options = getCollegeOptions();
      var selectedOption = options.filter(function (option) {
        return option.getAttribute('aria-selected') === 'true';
      })[0] || options[0];
      if (selectedOption) {
        selectedOption.focus();
      }
    } else if (returnFocus) {
      elements.collegeTrigger.focus();
    }
  }

  /* ------------------------------------------------------------------------
     四级联动：学院 → 专业 → 年级 → 课程
     - 上一级改变时立即重置并重建下一级选项
     - 已选层级作为筛选条件，列表与分页在 renderBooks 中同步刷新
     ------------------------------------------------------------------------ */
  function setCascadeOptions(select, placeholder, items, disabled) {
    if (!select) {
      return;
    }
    var html = '<option value="">' + escapeHTML(placeholder) + '</option>';
    if (!disabled) {
      items.forEach(function (item) {
        html += '<option value="' + escapeHTML(item.id) + '">' + escapeHTML(item.name) + '</option>';
      });
    }
    select.innerHTML = html;
    select.disabled = !!disabled;
  }

  function populateMajorOptions() {
    var college = getCollege(state.collegeId);
    if (!college) {
      state.majorId = '';
      setCascadeOptions(elements.majorSelect, '请先选择学院', [], true);
      return;
    }
    setCascadeOptions(elements.majorSelect, '全部专业', college.majors || [], false);
    if (!getMajor(state.collegeId, state.majorId)) {
      state.majorId = '';
    }
    elements.majorSelect.value = state.majorId;
  }

  function populateGradeOptions() {
    var major = getMajor(state.collegeId, state.majorId);
    if (!major) {
      state.gradeId = '';
      setCascadeOptions(elements.gradeSelect, '请先选择专业', [], true);
      return;
    }
    setCascadeOptions(elements.gradeSelect, '全部年级', major.grades || [], false);
    if (!getGrade(state.collegeId, state.majorId, state.gradeId)) {
      state.gradeId = '';
    }
    elements.gradeSelect.value = state.gradeId;
  }

  function populateCourseOptions() {
    var grade = getGrade(state.collegeId, state.majorId, state.gradeId);
    if (!grade) {
      state.courseId = '';
      setCascadeOptions(elements.courseSelect, '请先选择年级', [], true);
      return;
    }
    setCascadeOptions(elements.courseSelect, '全部课程', grade.courses || [], false);
    if (!getCourse(state.collegeId, state.majorId, state.gradeId, state.courseId)) {
      state.courseId = '';
    }
    elements.courseSelect.value = state.courseId;
  }

  function syncCascadeHighlight() {
    var pairs = [
      [elements.collegeDropdown, state.collegeId],
      [elements.majorSelect, state.majorId],
      [elements.gradeSelect, state.gradeId],
      [elements.courseSelect, state.courseId]
    ];
    pairs.forEach(function (pair) {
      var wrapper = pair[0] && pair[0].closest ? pair[0].closest('.home-cascade__field') : null;
      if (wrapper) {
        wrapper.classList.toggle('is-selected', !!pair[1]);
      }
    });
  }

  function populateCascadeControls() {
    populateMajorOptions();
    populateGradeOptions();
    populateCourseOptions();
    syncCascadeHighlight();
  }

  /* ------------------------------------------------------------------------
     价格区间工具
     ------------------------------------------------------------------------ */
  function parseNumber(value) {
    if (value === null || value === undefined || value === '') {
      return null;
    }
    var number = Number(value);
    return Number.isFinite(number) && number >= 0 ? number : null;
  }

  function formatNumber(value) {
    return String(Number(value));
  }

  function formatBound(value) {
    return Number(value)
      .toFixed(2)
      .replace(/\.00$/, '')
      .replace(/(\.\d)0$/, '$1');
  }

  function detectPriceRange() {
    var keys = Object.keys(PRICE_RANGES);
    for (var i = 0; i < keys.length; i += 1) {
      var range = PRICE_RANGES[keys[i]];
      if (range.min === state.minPrice && range.max === state.maxPrice) {
        return keys[i];
      }
    }
    return 'custom';
  }

  function priceErrorMessage() {
    if (state.minPrice !== null && state.maxPrice !== null && state.minPrice > state.maxPrice) {
      return '最低价不能高于最高价，请调整价格区间。';
    }
    return '';
  }

  function priceRangeLabel() {
    if (state.minPrice === null && state.maxPrice === null) {
      return '';
    }
    if (state.maxPrice === null) {
      return '¥' + formatBound(state.minPrice) + ' 以上';
    }
    if (state.minPrice === null) {
      return '¥' + formatBound(state.maxPrice) + ' 以下';
    }
    return '¥' + formatBound(state.minPrice) + ' – ¥' + formatBound(state.maxPrice);
  }

  function writePriceInputs() {
    elements.minPrice.value = state.minPrice === null ? '' : formatNumber(state.minPrice);
    elements.maxPrice.value = state.maxPrice === null ? '' : formatNumber(state.maxPrice);
  }

  function syncPriceFeedback() {
    var message = priceErrorMessage();
    elements.priceError.textContent = message;
    elements.priceError.hidden = !message;
  }

  function syncOptionStates() {
    $all('[data-filter-category]', elements.categories).forEach(function (button) {
      var value = button.getAttribute('data-filter-category');
      button.setAttribute('aria-pressed', state.categories.indexOf(value) !== -1 ? 'true' : 'false');
    });
    $all('[data-filter-condition]', elements.conditions).forEach(function (button) {
      var value = button.getAttribute('data-filter-condition');
      button.setAttribute('aria-pressed', state.conditions.indexOf(value) !== -1 ? 'true' : 'false');
    });
    $all('[data-price-range]', elements.pricePresets).forEach(function (button) {
      button.setAttribute('aria-pressed', button.getAttribute('data-price-range') === state.priceRange ? 'true' : 'false');
    });
    syncCollegeDropdown();
    if (elements.majorSelect && !elements.majorSelect.disabled) {
      elements.majorSelect.value = state.majorId;
    }
    if (elements.gradeSelect && !elements.gradeSelect.disabled) {
      elements.gradeSelect.value = state.gradeId;
    }
    if (elements.courseSelect && !elements.courseSelect.disabled) {
      elements.courseSelect.value = state.courseId;
    }
    syncCascadeHighlight();
    elements.sortSelect.value = state.sort;
  }

  /* ------------------------------------------------------------------------
     筛选 + 排序
     ------------------------------------------------------------------------ */
  function getFilteredBooks() {
    var tokens = state.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return onSaleBooks.filter(function (book) {
      if (state.collegeId && book.collegeId !== state.collegeId) {
        return false;
      }
      if (state.majorId && book.majorId !== state.majorId) {
        return false;
      }
      if (state.gradeId && book.gradeId !== state.gradeId) {
        return false;
      }
      if (state.courseId && book.courseId !== state.courseId) {
        return false;
      }
      if (state.categories.length && state.categories.indexOf(book.category) === -1) {
        return false;
      }
      if (state.conditions.length && state.conditions.indexOf(book.condition) === -1) {
        return false;
      }
      if (state.minPrice !== null && book.price < state.minPrice) {
        return false;
      }
      if (state.maxPrice !== null && book.price > state.maxPrice) {
        return false;
      }
      if (tokens.length) {
        var matched = tokens.every(function (token) {
          return book.searchText.indexOf(token) !== -1;
        });
        if (!matched) {
          return false;
        }
      }
      return true;
    });
  }

  function timeDesc(a, b) {
    return new Date(b.listedAt).getTime() - new Date(a.listedAt).getTime();
  }

  function timeAsc(a, b) {
    return new Date(a.listedAt).getTime() - new Date(b.listedAt).getTime();
  }

  function sortBooks(list) {
    var sorted = list.slice();
    switch (state.sort) {
      case 'price-asc':
        sorted.sort(function (a, b) {
          return a.price - b.price || timeDesc(a, b) || a.id.localeCompare(b.id);
        });
        break;
      case 'price-desc':
        sorted.sort(function (a, b) {
          return b.price - a.price || timeDesc(a, b) || a.id.localeCompare(b.id);
        });
        break;
      case 'time-desc':
        sorted.sort(function (a, b) {
          return timeDesc(a, b) || a.id.localeCompare(b.id);
        });
        break;
      case 'time-asc':
        sorted.sort(function (a, b) {
          return timeAsc(a, b) || a.id.localeCompare(b.id);
        });
        break;
      default:
        // 综合推荐：推荐位按推荐顺序，其余按上架时间从新到旧。
        sorted.sort(function (a, b) {
          var aRank = a.recommended ? 0 : 1;
          var bRank = b.recommended ? 0 : 1;
          if (aRank !== bRank) {
            return aRank - bRank;
          }
          if (aRank === 0) {
            return (a.recommendRank || 99) - (b.recommendRank || 99);
          }
          return timeDesc(a, b) || a.id.localeCompare(b.id);
        });
    }
    return sorted;
  }

  /* ------------------------------------------------------------------------
     页签已移除：当前生效条件用可移除标签表示，并同步到「筛选」按钮计数
     ------------------------------------------------------------------------ */
  function getActiveChips() {
    var chips = [];
    if (state.q) {
      chips.push({ key: 'query', label: '关键词', value: state.q });
    }
    var college = getCollege(state.collegeId);
    if (college) {
      chips.push({ key: 'college', label: '学院', value: college.name });
    }
    var major = getMajor(state.collegeId, state.majorId);
    if (major) {
      chips.push({ key: 'major', label: '专业', value: major.name });
    }
    var grade = getGrade(state.collegeId, state.majorId, state.gradeId);
    if (grade) {
      chips.push({ key: 'grade', label: '年级', value: grade.name });
    }
    var course = getCourse(state.collegeId, state.majorId, state.gradeId, state.courseId);
    if (course) {
      chips.push({ key: 'course', label: '课程', value: course.name });
    }
    state.categories.forEach(function (key) {
      if (data.CATEGORIES[key]) {
        chips.push({ key: 'category:' + key, label: '类型', value: data.CATEGORIES[key].label });
      }
    });
    state.conditions.forEach(function (key) {
      if (data.CONDITIONS[key]) {
        chips.push({ key: 'condition:' + key, label: '成色', value: data.CONDITIONS[key].label });
      }
    });
    var priceLabel = priceRangeLabel();
    if (priceLabel) {
      chips.push({ key: 'price', label: '价格', value: priceLabel });
    }
    return chips;
  }

  function renderFilters() {
    if (!elements.filters) {
      return;
    }
    var chips = getActiveChips();
    if (elements.filterCount) {
      elements.filterCount.hidden = chips.length === 0;
      elements.filterCount.textContent = String(chips.length);
    }
    if (!chips.length) {
      elements.filters.innerHTML = '';
      elements.filters.hidden = true;
      return;
    }
    elements.filters.hidden = false;
    elements.filters.innerHTML =
      chips.map(function (chip) {
        return (
          '<button class="shelf-filter" type="button" data-clear-filter="' + escapeHTML(chip.key) + '" aria-label="移除筛选：' + escapeHTML(chip.label + ' ' + chip.value) + '">' +
            '<span class="shelf-filter__label">' + escapeHTML(chip.label) + '</span>' +
            '<span class="shelf-filter__value">' + escapeHTML(chip.value) + '</span>' +
            CLOSE_ICON +
          '</button>'
        );
      }).join('') +
      '<button class="link-button" type="button" data-clear-filter="all">清空筛选</button>';
  }

  function updateSummary(totalCount, page, totalPages) {
    if (!elements.summary) {
      return;
    }
    var text;
    if (totalCount === 0) {
      text = state.q
        ? '没有找到与“' + state.q + '”匹配的在售教材'
        : '当前条件下没有在售教材';
    } else {
      text = '共找到 ' + totalCount + ' 本在售教材';
    }
    if (totalPages > 1) {
      text += ' · 第 ' + page + ' / ' + totalPages + ' 页';
    }
    elements.summary.textContent = text;
  }

  function updateCollegeStates() {
    $all('[data-college-id]', elements.collegeGrid).forEach(function (card) {
      card.setAttribute('aria-pressed', String(card.getAttribute('data-college-id') === state.collegeId));
    });
  }

  /**
   * 渲染分页控件：上一页 / 页码 / 下一页。
   */
  function renderPagination(totalPages) {
    var pagination = elements.pagination;
    if (!pagination) {
      return;
    }
    if (totalPages <= 1) {
      pagination.hidden = true;
      pagination.innerHTML = '';
      return;
    }

    var arrowLeft =
      '<svg class="shelf-page__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M19 12H5"></path><path d="m11 18-6-6 6-6"></path>' +
      '</svg>';
    var arrowRight =
      '<svg class="shelf-page__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M5 12h14"></path><path d="m13 6 6 6-6 6"></path>' +
      '</svg>';

    var html = '';
    html +=
      '<button class="shelf-page shelf-page--nav" type="button" data-page="' + (state.page - 1) + '" aria-label="上一页"' +
        (state.page === 1 ? ' disabled' : '') + '>' +
        arrowLeft + '<span class="shelf-page__text">上一页</span>' +
      '</button>';

    for (var pageNumber = 1; pageNumber <= totalPages; pageNumber += 1) {
      var isCurrent = pageNumber === state.page;
      html +=
        '<button class="shelf-page" type="button" data-page="' + pageNumber + '"' +
          (isCurrent ? ' aria-current="page"' : '') +
          ' aria-label="第 ' + pageNumber + ' 页' + (isCurrent ? '，当前页' : '') + '">' +
          pageNumber +
        '</button>';
    }

    html +=
      '<button class="shelf-page shelf-page--nav" type="button" data-page="' + (state.page + 1) + '" aria-label="下一页"' +
        (state.page === totalPages ? ' disabled' : '') + '>' +
        '<span class="shelf-page__text">下一页</span>' + arrowRight +
      '</button>';

    pagination.innerHTML = html;
    pagination.hidden = false;
  }

  function renderBooks() {
    var list = sortBooks(getFilteredBooks());
    var totalPages = list.length > 0 ? Math.ceil(list.length / PAGE_SIZE) : 0;

    if (totalPages === 0) {
      state.page = 1;
    } else if (state.page > totalPages) {
      state.page = totalPages;
    } else if (state.page < 1) {
      state.page = 1;
    }

    var start = (state.page - 1) * PAGE_SIZE;
    var visible = list.slice(start, start + PAGE_SIZE);

    elements.grid.innerHTML = visible.map(cards.renderBookCard).join('');
    elements.grid.hidden = visible.length === 0;
    elements.empty.hidden = list.length !== 0;

    renderFilters();
    renderPagination(totalPages);
    updateSummary(list.length, state.page, totalPages);
    updateCollegeStates();
    syncOptionStates();
    syncPriceFeedback();
  }

  function scrollToBooks() {
    if (!elements.books || typeof elements.books.scrollIntoView !== 'function') {
      return;
    }
    elements.books.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'start'
    });
  }

  /* ------------------------------------------------------------------------
     筛选面板开关 & 条件清除
     ------------------------------------------------------------------------ */
  function setFilterPanel(open) {
    if (!elements.filterPanel || !elements.filterToggle) {
      return;
    }
    elements.filterPanel.hidden = !open;
    elements.filterToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (!open) {
      setCollegeDropdown(false);
    }
  }

  function toggleValue(list, value) {
    var index = list.indexOf(value);
    if (index === -1) {
      list.push(value);
    } else {
      list.splice(index, 1);
    }
  }

  function resetFilters() {
    window.clearTimeout(priceTimer);
    state.q = '';
    state.collegeId = '';
    state.majorId = '';
    state.gradeId = '';
    state.courseId = '';
    state.categories = [];
    state.conditions = [];
    state.minPrice = null;
    state.maxPrice = null;
    state.priceRange = 'all';
    state.page = 1;
    if (elements.searchInput) {
      elements.searchInput.value = '';
    }
    if (elements.filterKeyword) {
      elements.filterKeyword.value = '';
    }
    writePriceInputs();
    populateCascadeControls();
    renderBooks();
  }

  function clearFilter(key) {
    if (key === 'all') {
      resetFilters();
      return;
    }
    var cascadeChanged = false;
    if (key === 'query') {
      state.q = '';
      if (elements.searchInput) {
        elements.searchInput.value = '';
      }
      if (elements.filterKeyword) {
        elements.filterKeyword.value = '';
      }
    } else if (key === 'college') {
      state.collegeId = '';
      state.majorId = '';
      state.gradeId = '';
      state.courseId = '';
      cascadeChanged = true;
    } else if (key === 'major') {
      state.majorId = '';
      state.gradeId = '';
      state.courseId = '';
      cascadeChanged = true;
    } else if (key === 'grade') {
      state.gradeId = '';
      state.courseId = '';
      cascadeChanged = true;
    } else if (key === 'course') {
      state.courseId = '';
      cascadeChanged = true;
    } else if (key === 'price') {
      state.minPrice = null;
      state.maxPrice = null;
      state.priceRange = 'all';
      writePriceInputs();
    } else if (key.indexOf('category:') === 0) {
      var category = key.slice('category:'.length);
      state.categories = state.categories.filter(function (value) {
        return value !== category;
      });
    } else if (key.indexOf('condition:') === 0) {
      var condition = key.slice('condition:'.length);
      state.conditions = state.conditions.filter(function (value) {
        return value !== condition;
      });
    } else {
      return;
    }
    state.page = 1;
    if (cascadeChanged) {
      populateCascadeControls();
    }
    renderBooks();
  }

  function syncQuery(value) {
    state.q = value;
    if (elements.searchInput) {
      elements.searchInput.value = value;
    }
    if (elements.filterKeyword) {
      elements.filterKeyword.value = value;
    }
    state.page = 1;
    renderBooks();
  }

  function handlePriceInput() {
    state.minPrice = parseNumber(elements.minPrice.value);
    state.maxPrice = parseNumber(elements.maxPrice.value);
    state.priceRange = detectPriceRange();
    state.page = 1;
    window.clearTimeout(priceTimer);
    priceTimer = window.setTimeout(renderBooks, 180);
  }

  function applyPriceRange(key) {
    var range = PRICE_RANGES[key];
    if (!range) {
      return;
    }
    window.clearTimeout(priceTimer);
    state.priceRange = key;
    state.minPrice = range.min;
    state.maxPrice = range.max;
    state.page = 1;
    writePriceInputs();
    renderBooks();
  }

  var priceTimer = null;

  /* ------------------------------------------------------------------------
     热门学院入口（按在售数量排序，点击也在当前页筛选）
     ------------------------------------------------------------------------ */
  function renderColleges() {
    if (!elements.collegeGrid) {
      return;
    }
    var sorted = data.colleges.slice().sort(function (a, b) {
      return (data.onSaleCountByCollege[b.id] || 0) - (data.onSaleCountByCollege[a.id] || 0);
    });
    elements.collegeGrid.innerHTML = sorted.map(function (college) {
      var count = data.onSaleCountByCollege[college.id] || 0;
      return (
        '<button class="college-card" type="button" data-college-id="' + escapeHTML(college.id) + '" aria-pressed="false">' +
          '<span class="college-card__icon" aria-hidden="true">' + escapeHTML(college.glyph || college.name.slice(0, 1)) + '</span>' +
          '<span class="college-card__body">' +
            '<span class="college-card__name">' + escapeHTML(college.name) + '</span>' +
            '<span class="college-card__count">在售 <strong>' + count + '</strong> 本</span>' +
          '</span>' +
          '<svg class="college-card__arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<path d="M5 12h14"></path><path d="m13 6 6 6-6 6"></path>' +
          '</svg>' +
        '</button>'
      );
    }).join('');
  }

  /* ------------------------------------------------------------------------
     账户区 / 登录状态 / CTA
     ------------------------------------------------------------------------ */
  function getSession() {
    return store && typeof store.getSession === 'function' ? store.getSession() : null;
  }

  function renderAccount() {
    if (!elements.account) {
      return;
    }
    var session = getSession();
    if (session) {
      var profile = store && typeof store.getProfile === 'function' ? store.getProfile(session.username) : null;
      var displayName = String((profile && profile.name) || session.nickname || session.username || '同学');
      var avatar = profile && profile.avatar ? String(profile.avatar) : '';
      var initial = Array.from(displayName.trim())[0] || '书';
      var avatarHTML = avatar
        ? '<span class="home-user__avatar home-user__avatar--image" aria-hidden="true"><img src="' + escapeHTML(avatar) + '" alt=""></span>'
        : '<span class="home-user__avatar" aria-hidden="true">' + escapeHTML(initial) + '</span>';
      elements.account.innerHTML =
        '<div class="home-user">' +
          avatarHTML +
          '<span class="home-user__name">' + escapeHTML(displayName) + '</span>' +
          '<button class="home-user__logout" type="button" data-home-logout aria-label="退出登录">退出</button>' +
        '</div>';
      var logoutButton = $('[data-home-logout]', elements.account);
      if (logoutButton) {
        logoutButton.addEventListener('click', function () {
          if (store && typeof store.clearSession === 'function') {
            store.clearSession();
          }
          renderAccount();
          renderBooks();
          showToast('已退出登录，期待下次再见。');
          var loginLink = $('.home-account__login', elements.account);
          if (loginLink) {
            loginLink.focus();
          }
        });
      }
    } else {
      elements.account.innerHTML =
        '<a class="home-account__login" href="login.html">登录</a>' +
        '<a class="btn btn--primary home-account__register" href="register.html">注册</a>';
    }
    if (elements.ctaLabel) {
      elements.ctaLabel.textContent = session ? '发布闲置教材' : '登录后发布教材';
    }
  }

  /* ------------------------------------------------------------------------
     顶栏移动端菜单
     ------------------------------------------------------------------------ */
  function setMenuOpen(open) {
    if (!elements.header || !elements.menuToggle) {
      return;
    }
    elements.header.classList.toggle('is-menu-open', open);
    elements.menuToggle.setAttribute('aria-expanded', String(open));
    elements.menuToggle.setAttribute(
      'aria-label',
      open ? '关闭导航菜单' : '打开导航菜单'
    );
  }

  function initMenu() {
    if (!elements.header || !elements.menuToggle || !elements.nav) {
      return;
    }
    elements.menuToggle.addEventListener('click', function () {
      setMenuOpen(!elements.header.classList.contains('is-menu-open'));
    });
    elements.nav.addEventListener('click', function (event) {
      var link = event.target.closest ? event.target.closest('a') : null;
      if (link) {
        setMenuOpen(false);
      }
    });
    document.addEventListener('click', function (event) {
      if (elements.header.classList.contains('is-menu-open') && !elements.header.contains(event.target)) {
        setMenuOpen(false);
      }
    });
    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') {
        return;
      }
      if (elements.header.classList.contains('is-menu-open')) {
        setMenuOpen(false);
        elements.menuToggle.focus();
      } else if (elements.filterPanel && !elements.filterPanel.hidden) {
        setFilterPanel(false);
        elements.filterToggle.focus();
      }
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 900) {
        setMenuOpen(false);
      }
    });
  }

  /* ------------------------------------------------------------------------
     事件绑定
     ------------------------------------------------------------------------ */
  function initEvents() {
    if (elements.searchForm && elements.searchInput) {
      elements.searchForm.addEventListener('submit', function (event) {
        event.preventDefault();
        syncQuery(elements.searchInput.value.trim());
        scrollToBooks();
      });
    }

    $all('[data-hot-query]').forEach(function (button) {
      button.addEventListener('click', function () {
        syncQuery(button.getAttribute('data-hot-query') || '');
        scrollToBooks();
      });
    });

    if (elements.filterToggle && elements.filterPanel) {
      elements.filterToggle.addEventListener('click', function () {
        setFilterPanel(elements.filterToggle.getAttribute('aria-expanded') !== 'true');
      });
    }

    if (elements.filterSearchForm && elements.filterKeyword) {
      elements.filterSearchForm.addEventListener('submit', function (event) {
        event.preventDefault();
        syncQuery(elements.filterKeyword.value.trim());
      });
    }

    if (elements.collegeDropdown && elements.collegeTrigger && elements.collegeList) {
      elements.collegeTrigger.addEventListener('click', function () {
        var opening = elements.collegeList.hidden;
        setCollegeDropdown(opening, !opening);
      });

      elements.collegeTrigger.addEventListener('keydown', function (event) {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          if (elements.collegeList.hidden) {
            setCollegeDropdown(true);
          }
        } else if (event.key === 'Escape' && !elements.collegeList.hidden) {
          event.preventDefault();
          event.stopPropagation();
          setCollegeDropdown(false, true);
        }
      });

      elements.collegeList.addEventListener('click', function (event) {
        var option = event.target.closest ? event.target.closest('[data-college-option]') : null;
        if (!option) {
          return;
        }
        state.collegeId = option.getAttribute('data-college-option') || '';
        state.majorId = '';
        state.gradeId = '';
        state.courseId = '';
        state.page = 1;
        setCollegeDropdown(false, true);
        populateCascadeControls();
        renderBooks();
      });

      elements.collegeList.addEventListener('keydown', function (event) {
        var options = getCollegeOptions();
        var current = options.indexOf(document.activeElement);
        if (!options.length) {
          return;
        }
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          setCollegeDropdown(false, true);
          return;
        }
        if (event.key === 'Tab') {
          setCollegeDropdown(false);
          return;
        }
        var next = null;
        if (event.key === 'ArrowDown') {
          next = options[(current + 1) % options.length];
        } else if (event.key === 'ArrowUp') {
          next = options[(current - 1 + options.length) % options.length];
        } else if (event.key === 'Home') {
          next = options[0];
        } else if (event.key === 'End') {
          next = options[options.length - 1];
        }
        if (next) {
          event.preventDefault();
          next.focus();
        }
      });

      document.addEventListener('click', function (event) {
        if (!elements.collegeList.hidden && !elements.collegeDropdown.contains(event.target)) {
          setCollegeDropdown(false);
        }
      });
    }

    if (elements.majorSelect) {
      elements.majorSelect.addEventListener('change', function () {
        var nextMajor = elements.majorSelect.value;
        if (!getMajor(state.collegeId, nextMajor)) {
          nextMajor = '';
        }
        state.majorId = nextMajor;
        elements.majorSelect.value = state.majorId;
        // 专业变化：年级选项与已选年级、课程一起重置，列表立即刷新。
        state.gradeId = '';
        state.courseId = '';
        state.page = 1;
        populateGradeOptions();
        populateCourseOptions();
        syncCascadeHighlight();
        renderBooks();
      });
    }

    if (elements.gradeSelect) {
      elements.gradeSelect.addEventListener('change', function () {
        var nextGrade = elements.gradeSelect.value;
        if (!getGrade(state.collegeId, state.majorId, nextGrade)) {
          nextGrade = '';
        }
        state.gradeId = nextGrade;
        elements.gradeSelect.value = state.gradeId;
        // 年级变化：课程选项与已选课程一起重置，列表立即刷新。
        state.courseId = '';
        state.page = 1;
        populateCourseOptions();
        syncCascadeHighlight();
        renderBooks();
      });
    }

    if (elements.courseSelect) {
      elements.courseSelect.addEventListener('change', function () {
        var nextCourse = elements.courseSelect.value;
        if (!getCourse(state.collegeId, state.majorId, state.gradeId, nextCourse)) {
          nextCourse = '';
        }
        state.courseId = nextCourse;
        elements.courseSelect.value = state.courseId;
        state.page = 1;
        syncCascadeHighlight();
        renderBooks();
      });
    }

    if (elements.categories) {
      elements.categories.addEventListener('click', function (event) {
        var button = event.target.closest ? event.target.closest('[data-filter-category]') : null;
        if (!button) {
          return;
        }
        toggleValue(state.categories, button.getAttribute('data-filter-category'));
        state.page = 1;
        renderBooks();
      });
    }

    if (elements.conditions) {
      elements.conditions.addEventListener('click', function (event) {
        var button = event.target.closest ? event.target.closest('[data-filter-condition]') : null;
        if (!button) {
          return;
        }
        toggleValue(state.conditions, button.getAttribute('data-filter-condition'));
        state.page = 1;
        renderBooks();
      });
    }

    if (elements.pricePresets) {
      elements.pricePresets.addEventListener('click', function (event) {
        var button = event.target.closest ? event.target.closest('[data-price-range]') : null;
        if (button) {
          applyPriceRange(button.getAttribute('data-price-range'));
        }
      });
    }

    if (elements.minPrice) {
      elements.minPrice.addEventListener('input', handlePriceInput);
      elements.maxPrice.addEventListener('input', handlePriceInput);
      elements.minPrice.addEventListener('change', function () {
        window.clearTimeout(priceTimer);
        handlePriceInput();
      });
      elements.maxPrice.addEventListener('change', function () {
        window.clearTimeout(priceTimer);
        handlePriceInput();
      });
    }

    if (elements.sortSelect) {
      elements.sortSelect.addEventListener('change', function () {
        if (VALID_SORTS.indexOf(elements.sortSelect.value) === -1) {
          elements.sortSelect.value = 'default';
        }
        state.sort = elements.sortSelect.value;
        state.page = 1;
        renderBooks();
      });
    }

    if (elements.filters) {
      elements.filters.addEventListener('click', function (event) {
        var button = event.target.closest ? event.target.closest('[data-clear-filter]') : null;
        if (!button) {
          return;
        }
        clearFilter(button.getAttribute('data-clear-filter'));
      });
    }

    if (elements.emptyClear) {
      elements.emptyClear.addEventListener('click', function () {
        resetFilters();
      });
    }

    if (elements.filterReset) {
      elements.filterReset.addEventListener('click', function () {
        resetFilters();
      });
    }

    if (elements.pagination) {
      elements.pagination.addEventListener('click', function (event) {
        var button = event.target.closest ? event.target.closest('[data-page]') : null;
        if (!button || button.disabled) {
          return;
        }
        var page = parseInt(button.getAttribute('data-page'), 10);
        if (!page || page === state.page) {
          return;
        }
        state.page = page;
        renderBooks();
        scrollToBooks();
        var current = elements.pagination.querySelector('[aria-current="page"]');
        if (current && typeof current.focus === 'function') {
          current.focus({ preventScroll: true });
        }
      });
    }

    if (elements.ctaAction) {
      elements.ctaAction.addEventListener('click', function () {
        if (!getSession()) {
          window.location.href = 'login.html';
          return;
        }
        window.location.href = 'publish.html';
      });
    }
  }

  /* ------------------------------------------------------------------------
     启动
     ------------------------------------------------------------------------ */
  renderStats();
  renderColleges();
  renderFilterOptions();
  populateCollegeOptions();
  populateCascadeControls();
  writePriceInputs();
  renderAccount();
  initMenu();
  initEvents();
  renderBooks();
})();
