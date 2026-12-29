/**
 * 书循环 BookLoop · 发布闲置教材 publish.html
 * ---------------------------------------------------------------------------
 * - 只有登录用户可以发布；登录账号就是新教材的卖家
 * - 学院 → 专业 → 年级 → 课程 四级联动（选项来自 js/data.js）
 * - 发布前进行 JavaScript 校验：书名、课程、课程类型、成色、原价 / 售价、联系方式
 * - 校验通过后调用 BookLoopStore.createListing，卖家由 store 强制从登录会话写入，
 *   不接收页面提交的卖家字段；保存后跳转到新教材详情页。
 */
(function () {
  'use strict';

  var data = window.BookLoopData;
  var store = window.BookLoopStore;
  if (!data || !store) {
    return;
  }

  function $(selector, root) {
    return (root || document).querySelector(selector);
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

  var elements = {
    header: $('#publish-header'),
    menuToggle: $('#publish-menu-toggle'),
    nav: $('#publish-nav'),
    account: $('#publish-account'),
    gate: $('#publish-gate'),
    content: $('#publish-content'),
    form: $('#publish-form'),
    title: $('#publish-title'),
    author: $('#publish-author'),
    contact: $('#publish-contact'),
    college: $('#publish-college'),
    major: $('#publish-major'),
    grade: $('#publish-grade'),
    course: $('#publish-course'),
    category: $('#publish-category'),
    condition: $('#publish-condition'),
    originalPrice: $('#publish-original-price'),
    price: $('#publish-price'),
    discountPreview: $('#publish-discount-preview'),
    submit: $('#publish-submit'),
    status: $('#publish-status'),
    toast: $('#publish-toast'),
    sellerAvatar: $('#publish-seller-avatar'),
    sellerName: $('#publish-seller-name'),
    sellerHandle: $('#publish-seller-handle'),
    sellerNoteName: $('#publish-seller-note-name')
  };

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
    }, 2600);
  }

  function getSession() {
    return store && typeof store.getSession === 'function' ? store.getSession() : null;
  }

  /* ------------------------------------------------------------------------
     账户区 & 移动端菜单
     ------------------------------------------------------------------------ */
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
          '<button class="home-user__logout" type="button" data-publish-logout aria-label="退出登录">退出</button>' +
        '</div>';
      var logoutButton = $('[data-publish-logout]', elements.account);
      if (logoutButton) {
        logoutButton.addEventListener('click', function () {
          store.clearSession();
          renderAccount();
          updateAccess();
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
  }

  function setMenuOpen(open) {
    if (!elements.header || !elements.menuToggle) {
      return;
    }
    elements.header.classList.toggle('is-menu-open', open);
    elements.menuToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    elements.menuToggle.setAttribute('aria-label', open ? '关闭导航菜单' : '打开导航菜单');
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
      if (event.key === 'Escape' && elements.header.classList.contains('is-menu-open')) {
        setMenuOpen(false);
        elements.menuToggle.focus();
      }
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 900) {
        setMenuOpen(false);
      }
    });
  }

  /* ------------------------------------------------------------------------
     登录状态：未登录只能看到登录提示；登录后显示表单与卖家预览
     ------------------------------------------------------------------------ */
  function updateAccess() {
    var session = getSession();
    if (!session) {
      elements.gate.hidden = false;
      elements.content.hidden = true;
      return false;
    }
    elements.gate.hidden = true;
    elements.content.hidden = false;
    var name = String(session.nickname || session.username || '同学');
    elements.sellerAvatar.textContent = Array.from(name.trim())[0] || '书';
    elements.sellerName.textContent = name;
    elements.sellerHandle.textContent = '@' + (session.username || '');
    if (elements.sellerNoteName) {
      elements.sellerNoteName.textContent = name;
    }
    return true;
  }

  /* ------------------------------------------------------------------------
     表单选项
     ------------------------------------------------------------------------ */
  function optionHTML(value, label) {
    return '<option value="' + escapeHTML(value) + '">' + escapeHTML(label) + '</option>';
  }

  function populateStaticOptions() {
    var category = '<option value="">请选择课程类型</option>';
    Object.keys(data.CATEGORIES).forEach(function (key) {
      category += optionHTML(key, data.CATEGORIES[key].label);
    });
    elements.category.innerHTML = category;

    var condition = '<option value="">请选择成色</option>';
    Object.keys(data.CONDITIONS).forEach(function (key) {
      condition += optionHTML(key, data.CONDITIONS[key].label);
    });
    elements.condition.innerHTML = condition;

    var college = '<option value="">请选择学院</option>';
    data.colleges.forEach(function (item) {
      college += optionHTML(item.id, item.name);
    });
    elements.college.innerHTML = college;
  }

  function getCollege(id) {
    for (var i = 0; i < data.colleges.length; i += 1) {
      if (data.colleges[i].id === id) {
        return data.colleges[i];
      }
    }
    return null;
  }

  function getMajor(collegeId, id) {
    var college = getCollege(collegeId);
    if (!college) {
      return null;
    }
    for (var i = 0; i < college.majors.length; i += 1) {
      if (college.majors[i].id === id) {
        return college.majors[i];
      }
    }
    return null;
  }

  function getGrade(collegeId, majorId, id) {
    var major = getMajor(collegeId, majorId);
    if (!major) {
      return null;
    }
    for (var i = 0; i < major.grades.length; i += 1) {
      if (major.grades[i].id === id) {
        return major.grades[i];
      }
    }
    return null;
  }

  function getCourse(collegeId, majorId, gradeId, id) {
    var grade = getGrade(collegeId, majorId, gradeId);
    if (!grade) {
      return null;
    }
    for (var i = 0; i < grade.courses.length; i += 1) {
      if (grade.courses[i].id === id) {
        return grade.courses[i];
      }
    }
    return null;
  }

  function populateMajors() {
    var college = getCollege(elements.college.value);
    if (!college) {
      elements.major.innerHTML = '<option value="">先选择学院</option>';
      elements.major.disabled = true;
      return;
    }
    var html = '<option value="">请选择专业</option>';
    college.majors.forEach(function (item) {
      html += optionHTML(item.id, item.name);
    });
    elements.major.innerHTML = html;
    elements.major.disabled = false;
  }

  function populateGrades() {
    var major = getMajor(elements.college.value, elements.major.value);
    if (!major) {
      elements.grade.innerHTML = '<option value="">先选择专业</option>';
      elements.grade.disabled = true;
      return;
    }
    var html = '<option value="">请选择年级</option>';
    major.grades.forEach(function (item) {
      html += optionHTML(item.id, item.name);
    });
    elements.grade.innerHTML = html;
    elements.grade.disabled = false;
  }

  function populateCourses() {
    var grade = getGrade(elements.college.value, elements.major.value, elements.grade.value);
    if (!grade) {
      elements.course.innerHTML = '<option value="">先选择年级</option>';
      elements.course.disabled = true;
      return;
    }
    var html = '<option value="">请选择课程</option>';
    grade.courses.forEach(function (item) {
      html += optionHTML(item.id, item.name);
    });
    elements.course.innerHTML = html;
    elements.course.disabled = false;
  }

  /* ------------------------------------------------------------------------
     校验与状态提示
     ------------------------------------------------------------------------ */
  var VALIDATED_FIELDS = [
    elements.title,
    elements.author,
    elements.contact,
    elements.college,
    elements.major,
    elements.grade,
    elements.course,
    elements.category,
    elements.condition,
    elements.originalPrice,
    elements.price
  ];

  function errorElement(field) {
    return document.getElementById(field.id + '-error');
  }

  function setFieldError(field, message) {
    if (!field) {
      return;
    }
    field.setAttribute('aria-invalid', 'true');
    var error = errorElement(field);
    if (error) {
      error.textContent = message;
      error.hidden = false;
    }
  }

  function clearFieldError(field) {
    if (!field) {
      return;
    }
    field.removeAttribute('aria-invalid');
    var error = errorElement(field);
    if (error) {
      error.textContent = '';
      error.hidden = true;
    }
  }

  function setStatus(message, state) {
    if (!message) {
      elements.status.hidden = true;
      elements.status.textContent = '';
      elements.status.removeAttribute('data-state');
      return;
    }
    elements.status.textContent = message;
    elements.status.hidden = false;
    elements.status.setAttribute('data-state', state || '');
  }

  function parseMoney(raw) {
    var value = String(raw || '').trim();
    if (value === '') {
      return null;
    }
    if (!/^\d+(\.\d{1,2})?$/.test(value)) {
      return NaN;
    }
    var number = Number(value);
    return isFinite(number) && number > 0 ? number : NaN;
  }

  function updateDiscountPreview() {
    var original = parseMoney(elements.originalPrice.value);
    var price = parseMoney(elements.price.value);
    if (typeof original === 'number' && isFinite(original) && typeof price === 'number' && isFinite(price) && price <= original) {
      var discount = data.calculateDiscount(price, original);
      elements.discountPreview.textContent = '折扣预览：' + discount.text + ' · 比原价省 ¥' + (original - price).toFixed(2);
    } else {
      elements.discountPreview.textContent = '填写原价和售价后，这里会显示折扣预览。';
    }
  }

  function validateForm() {
    var invalid = [];
    VALIDATED_FIELDS.forEach(clearFieldError);

    function fail(field, message) {
      setFieldError(field, message);
      invalid.push(field);
    }

    var title = elements.title.value.trim();
    if (!title) {
      fail(elements.title, '请填写教材书名。');
    } else if (title.length < 2) {
      fail(elements.title, '书名至少写 2 个字。');
    } else if (title.length > 40) {
      fail(elements.title, '书名不能超过 40 个字。');
    }

    var author = elements.author.value.trim();
    if (author.length > 30) {
      fail(elements.author, '作者不能超过 30 个字。');
    }

    var contact = elements.contact.value.trim();
    if (!contact) {
      fail(elements.contact, '请填写联系方式，方便买家支付后联系你。');
    } else if (contact.length < 2) {
      fail(elements.contact, '联系方式至少写 2 个字符。');
    } else if (contact.length > 40) {
      fail(elements.contact, '联系方式不能超过 40 个字符。');
    }

    if (!elements.college.value) {
      fail(elements.college, '请选择所属学院。');
    }
    if (!elements.major.value) {
      fail(elements.major, '请选择专业。');
    }
    if (!elements.grade.value) {
      fail(elements.grade, '请选择年级。');
    }
    if (!elements.course.value) {
      fail(elements.course, '请选择课程。');
    }
    if (!elements.category.value) {
      fail(elements.category, '请选择课程类型。');
    }
    if (!elements.condition.value) {
      fail(elements.condition, '请选择成色。');
    }

    var original = parseMoney(elements.originalPrice.value);
    var price = parseMoney(elements.price.value);
    if (elements.originalPrice.value.trim() === '') {
      fail(elements.originalPrice, '请填写原价。');
    } else if (original === null || isNaN(original)) {
      fail(elements.originalPrice, '原价请输入大于 0 的数字，最多两位小数。');
    }
    if (elements.price.value.trim() === '') {
      fail(elements.price, '请填写售价。');
    } else if (price === null || isNaN(price)) {
      fail(elements.price, '售价请输入大于 0 的数字，最多两位小数。');
    }
    if (original && price && price > original) {
      fail(elements.price, '售价不能高于原价。');
    }

    if (invalid.length) {
      setStatus('还有 ' + invalid.length + ' 项信息需要检查，请查看标红的输入框。', 'error');
      invalid[0].focus();
      if (invalid[0].scrollIntoView) {
        invalid[0].scrollIntoView({ block: 'center', behavior: 'auto' });
      }
      return false;
    }
    return true;
  }

  /* ------------------------------------------------------------------------
     事件绑定
     ------------------------------------------------------------------------ */
  elements.college.addEventListener('change', function () {
    clearFieldError(elements.college);
    populateMajors();
    populateGrades();
    populateCourses();
    clearFieldError(elements.major);
    clearFieldError(elements.grade);
    clearFieldError(elements.course);
  });

  elements.major.addEventListener('change', function () {
    clearFieldError(elements.major);
    populateGrades();
    populateCourses();
    clearFieldError(elements.grade);
    clearFieldError(elements.course);
  });

  elements.grade.addEventListener('change', function () {
    clearFieldError(elements.grade);
    populateCourses();
    clearFieldError(elements.course);
  });

  elements.course.addEventListener('change', function () {
    clearFieldError(elements.course);
  });

  elements.form.addEventListener('input', function (event) {
    clearFieldError(event.target);
    if (event.target === elements.originalPrice || event.target === elements.price) {
      updateDiscountPreview();
    }
    if (elements.status.getAttribute('data-state') === 'error') {
      setStatus('');
    }
  });

  elements.form.addEventListener('change', function (event) {
    clearFieldError(event.target);
    if (event.target === elements.originalPrice || event.target === elements.price) {
      updateDiscountPreview();
    }
  });

  var publishing = false;
  elements.form.addEventListener('submit', function (event) {
    event.preventDefault();
    if (publishing) {
      return;
    }
    if (!getSession()) {
      updateAccess();
      return;
    }
    if (!validateForm()) {
      return;
    }
    var payload = {
      title: elements.title.value.trim(),
      author: elements.author.value.trim(),
      contact: elements.contact.value.trim(),
      collegeId: elements.college.value,
      majorId: elements.major.value,
      gradeId: elements.grade.value,
      courseId: elements.course.value,
      category: elements.category.value,
      condition: elements.condition.value,
      originalPrice: Number(elements.originalPrice.value),
      price: Number(elements.price.value)
    };
    publishing = true;
    elements.submit.disabled = true;
    elements.submit.textContent = '正在发布…';
    setStatus('正在保存教材信息并绑定卖家身份…', 'loading');
    window.setTimeout(function () {
      var result = store.createListing(payload);
      if (!result || !result.ok) {
        publishing = false;
        elements.submit.disabled = false;
        elements.submit.textContent = '立即发布';
        if (result && result.reason === 'auth') {
          updateAccess();
        } else {
          setStatus(
            result && result.reason === 'storage'
              ? '发布失败：当前浏览器本地存储不可用或已满，请释放空间后重试。'
              : '发布失败：请检查填写的信息后再试一次。',
            'error'
          );
        }
        return;
      }
      elements.submit.textContent = '发布成功';
      setStatus('发布成功，你已成为这本教材的卖家，正在前往详情页…', 'success');
      showToast('教材已上架成功，卖家：' + result.listing.sellerName);
      window.setTimeout(function () {
        window.location.href = 'detail.html?book=' + encodeURIComponent(result.listing.id);
      }, 450);
    }, 280);
  });

  /* ------------------------------------------------------------------------
     启动
     ------------------------------------------------------------------------ */
  renderAccount();
  initMenu();
  populateStaticOptions();
  updateAccess();
})();
