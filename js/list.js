/**
 * 书循环 BookLoop · 在售教材筛选列表 list.html
 * ---------------------------------------------------------------------------
 * 支持以下条件任意组合（全部在浏览器内完成）：
 *   - 关键词（空格分词全部命中：书名 / 作者 / 课程 / 学院 / 专业）
 *   - 学院 → 专业 → 年级 → 课程 四级联动
 *   - 课程类型（教材教辅 / 考研资料 / 课外读物，可多选）
 *   - 成色（可多选，显示分色标签）
 *   - 价格区间（¥ 最低价 / 最高价，或常用区间快捷按钮）
 *   - 排序：综合推荐 / 价格从低到高 / 价格从高到低 / 上架时间最新 / 上架时间最早
 *   - 分页：每页 6 本；筛选或排序变化回到第 1 页
 * 状态还会同步进 URL 查询参数，刷新 / 复制链接可保留当前筛选与排序。
 */
(function () {
  'use strict';

  var data = window.BookLoopData;
  var store = window.BookLoopStore;
  var cards = window.BookLoopCards;
  if (!data || !cards) {
    return;
  }

  var PAGE_SIZE = 6;
  var onSaleBooks = data.onSaleBooks;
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

  function $(selector, root) {
    return (root || document).querySelector(selector);
  }

  function $all(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  function escapeHTML(value) {
    return cards.escapeHTML(value);
  }

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  var elements = {
    main: $('#main'),
    header: $('#list-header'),
    nav: $('#list-nav'),
    menuToggle: $('#list-menu-toggle'),
    account: $('#list-account'),
    toast: $('#list-toast'),
    panel: $('#filter-panel'),
    panelToggle: $('#filter-toggle'),
    activeCount: $('#filter-active-count'),
    resetTop: $('#filter-reset-top'),
    searchForm: $('#filter-search-form'),
    keyword: $('#filter-keyword'),
    college: $('#filter-college'),
    major: $('#filter-major'),
    grade: $('#filter-grade'),
    course: $('#filter-course'),
    categories: $('#filter-categories'),
    conditions: $('#filter-conditions'),
    minPrice: $('#filter-min-price'),
    maxPrice: $('#filter-max-price'),
    priceError: $('#filter-price-error'),
    pricePresets: $('#filter-price-presets'),
    sort: $('#sort-select'),
    summary: $('#list-summary'),
    active: $('#list-active'),
    results: $('#list-results'),
    grid: $('#list-grid'),
    pagination: $('#list-pagination'),
    empty: $('#list-empty'),
    emptyClear: $('#list-empty-clear')
  };

  /* ------------------------------------------------------------------------
     数据查询工具：学院 → 专业 → 年级 → 课程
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
    if (!college) {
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
    if (!major) {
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
    if (!grade) {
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
     URL 参数 → 初始 state（刷新 / 分享链接可恢复筛选与排序）
     ------------------------------------------------------------------------ */
  function parseNumber(value) {
    if (value === null || value === undefined || value === '') {
      return null;
    }
    var number = Number(value);
    return Number.isFinite(number) && number >= 0 ? number : null;
  }

  function readStateFromURL() {
    var params = new URLSearchParams(window.location.search);
    state.q = String(params.get('q') || '').trim().slice(0, 40);

    var college = getCollege(params.get('college') || '');
    if (college) {
      state.collegeId = college.id;
      var major = getMajor(college.id, params.get('major') || '');
      if (major) {
        state.majorId = major.id;
        var grade = getGrade(college.id, major.id, params.get('grade') || '');
        if (grade) {
          state.gradeId = grade.id;
          var course = getCourse(college.id, major.id, grade.id, params.get('course') || '');
          if (course) {
            state.courseId = course.id;
          }
        }
      }
    }

    state.categories = String(params.get('type') || '')
      .split(',')
      .filter(function (value) {
        return Object.prototype.hasOwnProperty.call(data.CATEGORIES, value);
      })
      .filter(function (value, index, list) {
        return list.indexOf(value) === index;
      });
    state.conditions = String(params.get('condition') || '')
      .split(',')
      .filter(function (value) {
        return Object.prototype.hasOwnProperty.call(data.CONDITIONS, value);
      })
      .filter(function (value, index, list) {
        return list.indexOf(value) === index;
      });

    state.minPrice = parseNumber(params.get('min'));
    state.maxPrice = parseNumber(params.get('max'));
    state.priceRange = detectPriceRange();

    var sort = params.get('sort');
    if (VALID_SORTS.indexOf(sort) !== -1) {
      state.sort = sort;
    }

    var page = parseInt(params.get('page'), 10);
    if (Number.isFinite(page) && page >= 1) {
      state.page = page;
    }
  }

  function syncURL() {
    var params = new URLSearchParams();
    if (state.q) {
      params.set('q', state.q);
    }
    if (state.collegeId) {
      params.set('college', state.collegeId);
    }
    if (state.majorId) {
      params.set('major', state.majorId);
    }
    if (state.gradeId) {
      params.set('grade', state.gradeId);
    }
    if (state.courseId) {
      params.set('course', state.courseId);
    }
    if (state.categories.length) {
      params.set('type', state.categories.join(','));
    }
    if (state.conditions.length) {
      params.set('condition', state.conditions.join(','));
    }
    if (state.minPrice !== null) {
      params.set('min', formatNumber(state.minPrice));
    }
    if (state.maxPrice !== null) {
      params.set('max', formatNumber(state.maxPrice));
    }
    if (state.sort !== 'default') {
      params.set('sort', state.sort);
    }
    if (state.page > 1) {
      params.set('page', String(state.page));
    }
    try {
      var url = new URL(window.location.href);
      url.search = params.toString();
      window.history.replaceState(null, '', url.href);
    } catch (error) {
      // file:// 或旧浏览器可能禁用 history；筛选功能本身不受影响。
    }
  }

  /* ------------------------------------------------------------------------
     人口控制：学院 / 专业 / 年级 / 课程下拉
     ------------------------------------------------------------------------ */
  function populateCollegeOptions() {
    var html = '<option value="">全部学院</option>';
    data.colleges.forEach(function (college) {
      html += '<option value="' + escapeHTML(college.id) + '">' + escapeHTML(college.name) + '</option>';
    });
    elements.college.innerHTML = html;
    elements.college.value = state.collegeId || '';
  }

  function populateMajorOptions() {
    var college = getCollege(state.collegeId);
    if (!college) {
      elements.major.innerHTML = '<option value="">先选择学院</option>';
      elements.major.value = '';
      elements.major.disabled = true;
      return;
    }
    var html = '<option value="">全部专业</option>';
    college.majors.forEach(function (major) {
      html += '<option value="' + escapeHTML(major.id) + '">' + escapeHTML(major.name) + '</option>';
    });
    elements.major.innerHTML = html;
    elements.major.value = state.majorId || '';
    elements.major.disabled = false;
  }

  function populateGradeOptions() {
    var major = getMajor(state.collegeId, state.majorId);
    if (!major) {
      elements.grade.innerHTML = '<option value="">先选择专业</option>';
      elements.grade.value = '';
      elements.grade.disabled = true;
      return;
    }
    var html = '<option value="">全部年级</option>';
    major.grades.forEach(function (grade) {
      html += '<option value="' + escapeHTML(grade.id) + '">' + escapeHTML(grade.name) + '</option>';
    });
    elements.grade.innerHTML = html;
    elements.grade.value = state.gradeId || '';
    elements.grade.disabled = false;
  }

  function populateCourseOptions() {
    var grade = getGrade(state.collegeId, state.majorId, state.gradeId);
    if (!grade) {
      elements.course.innerHTML = '<option value="">先选择年级</option>';
      elements.course.value = '';
      elements.course.disabled = true;
      return;
    }
    var html = '<option value="">全部课程</option>';
    grade.courses.forEach(function (course) {
      html += '<option value="' + escapeHTML(course.id) + '">' + escapeHTML(course.name) + '</option>';
    });
    elements.course.innerHTML = html;
    elements.course.value = state.courseId || '';
    elements.course.disabled = false;
  }

  /* ------------------------------------------------------------------------
     动态筛选项：课程类型 / 成色（选项数量由数据计算）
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
    elements.sort.value = state.sort;
  }

  /* ------------------------------------------------------------------------
     价格区间
     ------------------------------------------------------------------------ */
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
    if (state.minPrice !== null && state.minPrice < 0) {
      return '最低价不能小于 0。';
    }
    if (state.maxPrice !== null && state.maxPrice < 0) {
      return '最高价不能小于 0。';
    }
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

  /* ------------------------------------------------------------------------
     筛选 & 排序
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
     当前筛选标签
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

  function renderActiveFilters() {
    var chips = getActiveChips();
    elements.active.hidden = chips.length === 0;
    elements.activeCount.hidden = chips.length === 0;
    elements.activeCount.textContent = String(chips.length);
    if (!chips.length) {
      elements.active.innerHTML = '';
      return;
    }
    elements.active.innerHTML =
      chips
        .map(function (chip) {
          return (
            '<button class="shelf-filter" type="button" data-clear-filter="' + escapeHTML(chip.key) + '" aria-label="移除筛选：' + escapeHTML(chip.label + ' ' + chip.value) + '">' +
              '<span class="shelf-filter__label">' + escapeHTML(chip.label) + '</span>' +
              '<span class="shelf-filter__value">' + escapeHTML(chip.value) + '</span>' +
              '<svg class="shelf-filter__close" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"></path></svg>' +
            '</button>'
          );
        })
        .join('') +
      '<button class="link-button" type="button" data-clear-filter="all">清空筛选</button>';
  }

  /* ------------------------------------------------------------------------
     分页 & 渲染
     ------------------------------------------------------------------------ */
  function renderPagination(totalPages) {
    if (totalPages <= 1) {
      elements.pagination.hidden = true;
      elements.pagination.innerHTML = '';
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
    elements.pagination.innerHTML = html;
    elements.pagination.hidden = false;
  }

  function renderAll() {
    var filtered = getFilteredBooks();
    var sorted = sortBooks(filtered);
    var total = sorted.length;
    var totalPages = total > 0 ? Math.ceil(total / PAGE_SIZE) : 0;

    if (totalPages === 0) {
      state.page = 1;
    } else if (state.page > totalPages) {
      state.page = totalPages;
    } else if (state.page < 1) {
      state.page = 1;
    }

    var start = (state.page - 1) * PAGE_SIZE;
    var visible = sorted.slice(start, start + PAGE_SIZE);
    elements.grid.innerHTML = visible.map(cards.renderBookCard).join('');
    elements.grid.hidden = total === 0;
    elements.empty.hidden = total !== 0;
    elements.summary.textContent = total === 0
      ? '没有找到符合条件的教材'
      : '共找到 ' + total + ' 本在售教材' + (totalPages > 1 ? ' · 第 ' + state.page + ' / ' + totalPages + ' 页' : '');

    renderPagination(totalPages);
    renderActiveFilters();
    syncOptionStates();
    syncPriceFeedback();
    syncURL();
  }

  function afterPageChange() {
    var currentPageButton = $('.shelf-page[aria-current="page"]', elements.pagination);
    if (currentPageButton) {
      currentPageButton.focus({ preventScroll: true });
    }
    if (elements.results.scrollIntoView) {
      elements.results.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    }
  }

  /* ------------------------------------------------------------------------
     修改筛选条件的动作
     ------------------------------------------------------------------------ */
  function resetFilters() {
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
    elements.keyword.value = '';
    elements.college.value = '';
    populateMajorOptions();
    populateGradeOptions();
    populateCourseOptions();
    writePriceInputs();
    renderAll();
  }

  function removeFilter(key) {
    if (key === 'all') {
      resetFilters();
      return;
    }
    if (key === 'query') {
      state.q = '';
      elements.keyword.value = '';
    } else if (key === 'college') {
      state.collegeId = '';
      state.majorId = '';
      state.gradeId = '';
      state.courseId = '';
      elements.college.value = '';
      populateMajorOptions();
      populateGradeOptions();
      populateCourseOptions();
    } else if (key === 'major') {
      state.majorId = '';
      state.gradeId = '';
      state.courseId = '';
      populateGradeOptions();
      populateCourseOptions();
    } else if (key === 'grade') {
      state.gradeId = '';
      state.courseId = '';
      populateCourseOptions();
    } else if (key === 'course') {
      state.courseId = '';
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
    renderAll();
  }

  function toggleValue(list, value) {
    var index = list.indexOf(value);
    if (index === -1) {
      list.push(value);
    } else {
      list.splice(index, 1);
    }
  }

  var priceTimer = null;
  function handlePriceInput() {
    state.minPrice = parseNumber(elements.minPrice.value);
    state.maxPrice = parseNumber(elements.maxPrice.value);
    state.priceRange = detectPriceRange();
    state.page = 1;
    window.clearTimeout(priceTimer);
    priceTimer = window.setTimeout(renderAll, 180);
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
    renderAll();
  }

  /* ------------------------------------------------------------------------
     移动端筛选面板开关
     ------------------------------------------------------------------------ */
  function setFilterPanel(open) {
    elements.panel.classList.toggle('is-open', open);
    elements.panelToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  /* ------------------------------------------------------------------------
     顶栏：移动端汉堡菜单 & 登录会话
     ------------------------------------------------------------------------ */
  function initMenu() {
    if (!elements.menuToggle || !elements.nav) {
      return;
    }
    function setMenu(open) {
      elements.menuToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      elements.menuToggle.setAttribute('aria-label', open ? '关闭导航菜单' : '打开导航菜单');
      elements.nav.classList.toggle('is-open', open);
      if (elements.header) {
        elements.header.classList.toggle('is-menu-open', open);
      }
    }
    elements.menuToggle.addEventListener('click', function (event) {
      event.stopPropagation();
      setMenu(elements.menuToggle.getAttribute('aria-expanded') !== 'true');
    });
    elements.nav.addEventListener('click', function (event) {
      var link = event.target.closest ? event.target.closest('a') : null;
      if (link && window.matchMedia && window.matchMedia('(max-width: 900px)').matches) {
        setMenu(false);
      }
    });
    document.addEventListener('click', function (event) {
      if (!elements.header || !elements.header.contains(event.target)) {
        setMenu(false);
      }
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        if (elements.menuToggle.getAttribute('aria-expanded') === 'true') {
          setMenu(false);
          elements.menuToggle.focus();
        } else if (elements.panel.classList.contains('is-open')) {
          setFilterPanel(false);
          elements.panelToggle.focus();
        }
      }
    });
  }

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
    }, 2800);
  }

  function renderAccount() {
    if (!elements.account) {
      return;
    }
    var session = store && typeof store.getSession === 'function' ? store.getSession() : null;
    if (!session) {
      elements.account.innerHTML =
        '<a class="home-account__login" href="login.html">登录</a>' +
        '<a class="btn btn--primary home-account__register" href="register.html">注册</a>';
      return;
    }
    var profile = store && typeof store.getProfile === 'function' ? store.getProfile(session.username) : null;
    var nickname = (profile && profile.name) || session.nickname || session.username;
    var avatar = profile && profile.avatar ? String(profile.avatar) : '';
    var initial = Array.from(String(nickname))[0] || '书';
    var avatarHTML = avatar
      ? '<span class="home-user__avatar home-user__avatar--image" aria-hidden="true"><img src="' + escapeHTML(avatar) + '" alt=""></span>'
      : '<span class="home-user__avatar" aria-hidden="true">' + escapeHTML(initial) + '</span>';
    elements.account.innerHTML =
      '<span class="home-user">' +
        avatarHTML +
        '<span class="home-user__name">' + escapeHTML(nickname) + '</span>' +
      '</span>' +
      '<button class="home-account__logout" type="button" id="list-logout">退出</button>';
    var logout = $('#list-logout', elements.account);
    if (logout) {
      logout.addEventListener('click', function () {
        if (store && typeof store.clearSession === 'function') {
          store.clearSession();
        }
        renderAccount();
        showToast('已退出登录，期待下次再见。');
        var loginLink = $('.home-account__login', elements.account);
        if (loginLink) {
          loginLink.focus();
        }
      });
    }
  }

  /* ------------------------------------------------------------------------
     事件绑定
     ------------------------------------------------------------------------ */
  function bindEvents() {
    elements.searchForm.addEventListener('submit', function (event) {
      event.preventDefault();
      state.q = elements.keyword.value.trim();
      state.page = 1;
      renderAll();
      if (window.matchMedia && window.matchMedia('(max-width: 1140px)').matches) {
        setFilterPanel(false);
      }
      if (elements.results.scrollIntoView) {
        elements.results.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
      }
    });

    elements.college.addEventListener('change', function () {
      state.collegeId = elements.college.value;
      state.majorId = '';
      state.gradeId = '';
      state.courseId = '';
      state.page = 1;
      populateMajorOptions();
      populateGradeOptions();
      populateCourseOptions();
      renderAll();
    });
    elements.major.addEventListener('change', function () {
      state.majorId = elements.major.value;
      state.gradeId = '';
      state.courseId = '';
      state.page = 1;
      populateGradeOptions();
      populateCourseOptions();
      renderAll();
    });
    elements.grade.addEventListener('change', function () {
      state.gradeId = elements.grade.value;
      state.courseId = '';
      state.page = 1;
      populateCourseOptions();
      renderAll();
    });
    elements.course.addEventListener('change', function () {
      state.courseId = elements.course.value;
      state.page = 1;
      renderAll();
    });

    elements.categories.addEventListener('click', function (event) {
      var button = event.target.closest ? event.target.closest('[data-filter-category]') : null;
      if (!button) {
        return;
      }
      toggleValue(state.categories, button.getAttribute('data-filter-category'));
      state.page = 1;
      renderAll();
    });
    elements.conditions.addEventListener('click', function (event) {
      var button = event.target.closest ? event.target.closest('[data-filter-condition]') : null;
      if (!button) {
        return;
      }
      toggleValue(state.conditions, button.getAttribute('data-filter-condition'));
      state.page = 1;
      renderAll();
    });

    elements.pricePresets.addEventListener('click', function (event) {
      var button = event.target.closest ? event.target.closest('[data-price-range]') : null;
      if (button) {
        applyPriceRange(button.getAttribute('data-price-range'));
      }
    });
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

    elements.sort.addEventListener('change', function () {
      if (VALID_SORTS.indexOf(elements.sort.value) === -1) {
        elements.sort.value = 'default';
      }
      state.sort = elements.sort.value;
      state.page = 1;
      renderAll();
    });

    elements.active.addEventListener('click', function (event) {
      var button = event.target.closest ? event.target.closest('[data-clear-filter]') : null;
      if (button) {
        removeFilter(button.getAttribute('data-clear-filter'));
      }
    });

    elements.resetTop.addEventListener('click', resetFilters);
    elements.emptyClear.addEventListener('click', function () {
      resetFilters();
      if (elements.keyword && window.matchMedia && window.matchMedia('(max-width: 1140px)').matches) {
        setFilterPanel(false);
      }
      var firstCard = $('#list-grid .book-card');
      if (firstCard) {
        firstCard.setAttribute('tabindex', '-1');
        firstCard.focus({ preventScroll: true });
      }
    });

    elements.panelToggle.addEventListener('click', function () {
      setFilterPanel(elements.panelToggle.getAttribute('aria-expanded') !== 'true');
    });

    elements.pagination.addEventListener('click', function (event) {
      var button = event.target.closest ? event.target.closest('[data-page]') : null;
      if (!button || button.disabled) {
        return;
      }
      var totalPages = state.page && getFilteredBooks().length
        ? Math.ceil(getFilteredBooks().length / PAGE_SIZE)
        : 0;
      var page = parseInt(button.getAttribute('data-page'), 10);
      if (!Number.isFinite(page) || page < 1 || page > totalPages || page === state.page) {
        return;
      }
      state.page = page;
      renderAll();
      afterPageChange();
    });
  }

  /* ------------------------------------------------------------------------
     初始化
     ------------------------------------------------------------------------ */
  readStateFromURL();
  renderFilterOptions();
  populateCollegeOptions();
  populateMajorOptions();
  populateGradeOptions();
  populateCourseOptions();
  writePriceInputs();
  initMenu();
  renderAccount();
  bindEvents();
  renderAll();
})();
