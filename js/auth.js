/**
 * 书循环 BookLoop · 登录 / 注册页交互
 * ---------------------------------------------------------------------------
 * - 登录页：账号非空校验 → 与 localStorage 用户比对 → 保存会话并显示已登录状态。
 * - 注册页：非空 → 格式 → 两次密码一致性 → 用户名唯一性 → 写入本地用户表。
 * - 所有反馈都通过 DOM 文本呈现（textContent），不把用户输入拼进 HTML。
 */
(function () {
  'use strict';

  var store = window.BookLoopStore;
  if (!store) {
    return;
  }

  // 没有本地数据时自动补上默认账号 admin / 123456。
  store.ensureDefaultAdmin();

  /* ------------------------------------------------------------------------
     公共小工具
     ------------------------------------------------------------------------ */

  function $(selector, root) {
    return (root || document).querySelector(selector);
  }

  function $all(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  // 表单提示条里的图标（固定 SVG 字符串，不含任何用户输入）。
  var BANNER_ICONS = {
    error:
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 7.6v5.2"></path><path d="M12 16.1h.01"></path></svg>',
    success:
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="m8 12.3 2.7 2.7 5.5-5.5"></path></svg>',
    info:
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 11v5.2"></path><path d="M12 7.8h.01"></path></svg>'
  };

  /**
   * 显示 / 隐藏表单顶部提示条。
   * type: 'error' | 'success' | 'info'；message 为空字符串时隐藏。
   */
  function setBanner(banner, type, message) {
    if (!banner) {
      return;
    }
    banner.textContent = '';
    if (!message) {
      banner.hidden = true;
      banner.removeAttribute('data-type');
      return;
    }
    banner.hidden = false;
    banner.setAttribute('data-type', type);
    banner.setAttribute('role', type === 'error' ? 'alert' : 'status');

    var icon = document.createElement('span');
    icon.className = 'form-banner__icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = BANNER_ICONS[type] || BANNER_ICONS.info;

    var text = document.createElement('span');
    text.className = 'form-banner__text';
    text.textContent = message;

    banner.appendChild(icon);
    banner.appendChild(text);
  }

  /**
   * 设置某个输入框的错误状态。message 传空字符串即清除错误。
   */
  function setFieldError(input, message) {
    var field = input.closest('.field');
    var error = field ? $('.field__error', field) : null;
    if (message) {
      input.setAttribute('aria-invalid', 'true');
      if (error) {
        error.textContent = message;
        error.hidden = false;
      }
    } else {
      input.removeAttribute('aria-invalid');
      if (error) {
        error.textContent = '';
        error.hidden = true;
      }
    }
  }

  /**
   * 切换提交按钮状态：idle / loading / success，并更新按钮文字。
   */
  function setSubmitState(button, state, label) {
    button.setAttribute('data-state', state);
    button.disabled = state === 'loading' || state === 'success';
    var labelElement = $('.btn__label', button);
    if (labelElement) {
      labelElement.textContent = label;
    }
  }

  function formatLoginTime(value) {
    var date = new Date(value);
    if (isNaN(date.getTime())) {
      return '刚刚';
    }
    try {
      return new Intl.DateTimeFormat('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).format(date);
    } catch (error) {
      return date.toLocaleString();
    }
  }

  /* ------------------------------------------------------------------------
     密码显示 / 隐藏切换（两个页面共用）
     ------------------------------------------------------------------------ */
  $all('[data-password-toggle]').forEach(function (button) {
    button.addEventListener('click', function () {
      var input = document.getElementById(button.getAttribute('data-password-toggle'));
      if (!input) {
        return;
      }
      var willShow = input.type === 'password';
      input.type = willShow ? 'text' : 'password';
      button.setAttribute('aria-pressed', String(willShow));
      var label = willShow ? '隐藏密码' : '显示密码';
      button.setAttribute('aria-label', label);
      button.title = label;
    });
  });

  /* ------------------------------------------------------------------------
     登录页
     ------------------------------------------------------------------------ */
  function initLogin() {
    var form = $('#login-form');
    if (!form) {
      return;
    }

    var view = $('#login-view');
    var successPanel = $('#login-success');
    var banner = $('#login-banner');
    var usernameInput = $('#login-username');
    var passwordInput = $('#login-password');
    var submitButton = $('#login-submit');
    var submitLabel = $('.btn__label', submitButton);
    var logoutButton = $('#logout-button');
    var fillDemoButton = $('#fill-demo');
    var submitting = false;
    var successRedirectTimer = null;

    // 演示账号以 store.js 中的 DEFAULT_ADMIN 为唯一数据源，页面只负责展示。
    $all('[data-demo-value="username"]').forEach(function (element) {
      element.textContent = store.DEFAULT_ADMIN.username;
    });
    $all('[data-demo-value="password"]').forEach(function (element) {
      element.textContent = store.DEFAULT_ADMIN.password;
    });

    function clearCredentialError() {
      if (banner.getAttribute('data-type') === 'error') {
        setBanner(banner, 'info', '');
      }
      usernameInput.removeAttribute('aria-invalid');
      passwordInput.removeAttribute('aria-invalid');
    }

    /**
     * 渲染已登录状态：给 body 加类名切换到全屏欢迎画面，
     * 隐藏常规顶栏 / 页脚 / 登录表单，填充会话信息并把焦点交给全屏面板。
     */
    function showLoggedIn(session) {
      document.body.classList.add('is-login-success');
      view.hidden = true;
      successPanel.hidden = false;
      var displayName = session.nickname || session.username;
      // 全屏欢迎画面目前只保留标题 / 副标题；如果页面仍有账号信息节点，再填充会话详情。
      var accountElement = $('#login-success-account');
      var nicknameElement = $('#login-success-nickname');
      var timeElement = $('#login-success-time');
      if (accountElement) {
        accountElement.textContent = session.username;
      }
      if (nicknameElement) {
        nicknameElement.textContent = displayName;
      }
      if (timeElement) {
        timeElement.textContent = formatLoginTime(session.loginAt);
      }
      document.title = '登录成功 · 书循环 BookLoop';
      // 登录成功后清空表单里的密码，避免它继续留在 DOM 中。
      form.reset();
      // 小屏提交时可能已滚动到表单底部，切到全屏后回到画面顶端。
      window.scrollTo(0, 0);
      successPanel.focus({ preventScroll: true });
      // 欢迎画面停留片刻后自动回到主界面（首页已接入）。
      window.clearTimeout(successRedirectTimer);
      successRedirectTimer = window.setTimeout(function () {
        window.location.href = 'index.html';
      }, 1500);
    }

    // 一键填入演示账号。
    if (fillDemoButton) {
      var fillResetTimer = null;
      fillDemoButton.addEventListener('click', function () {
        if (submitting) {
          return;
        }
        usernameInput.value = store.DEFAULT_ADMIN.username;
        passwordInput.value = store.DEFAULT_ADMIN.password;
        setFieldError(usernameInput, '');
        setFieldError(passwordInput, '');
        clearCredentialError();
        fillDemoButton.textContent = '已填入';
        window.clearTimeout(fillResetTimer);
        fillResetTimer = window.setTimeout(function () {
          fillDemoButton.textContent = '一键填入';
        }, 1600);
        submitButton.focus({ preventScroll: true });
      });
    }

    // 用户重新输入时，撤销“账号或密码不正确”的整体错误，并清除两个字段的无效标记。
    [usernameInput, passwordInput].forEach(function (input) {
      input.addEventListener('input', function () {
        if (banner.getAttribute('data-type') === 'error') {
          setBanner(banner, 'info', '');
        }
        [usernameInput, passwordInput].forEach(function (peer) {
          peer.removeAttribute('aria-invalid');
          var error = peer.closest('.field').querySelector('.field__error');
          if (error) {
            error.textContent = '';
            error.hidden = true;
          }
        });
      });
    });

    // 登录提交：非空校验 → 模拟请求 → 校验凭据 → 保存会话。
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (submitting) {
        return;
      }

      clearCredentialError();
      setFieldError(usernameInput, '');
      setFieldError(passwordInput, '');

      var username = usernameInput.value.trim();
      var password = passwordInput.value;
      var firstInvalid = null;

      if (!username) {
        setFieldError(usernameInput, '请输入账号');
        firstInvalid = firstInvalid || usernameInput;
      }
      if (!password) {
        setFieldError(passwordInput, '请输入密码');
        firstInvalid = firstInvalid || passwordInput;
      }
      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }

      submitting = true;
      setSubmitState(submitButton, 'loading', '正在登录…');

      // 纯前端演示用短暂延时模拟请求，让 loading 状态可见。
      window.setTimeout(function () {
        var user = store.verifyCredentials(username, password);

        if (!user) {
          submitting = false;
          setSubmitState(submitButton, 'idle', '登录');
          usernameInput.setAttribute('aria-invalid', 'true');
          passwordInput.setAttribute('aria-invalid', 'true');
          setBanner(banner, 'error', '账号或密码不正确，请检查后重试。');
          passwordInput.focus();
          passwordInput.select();
          return;
        }

        var session = store.setSession(user);
        if (!session) {
          submitting = false;
          setSubmitState(submitButton, 'idle', '登录');
          setBanner(banner, 'error', '无法保存登录状态，请检查浏览器是否允许本地存储后重试。');
          return;
        }

        setSubmitState(submitButton, 'success', '登录成功');
        setBanner(banner, 'success', '登录成功，欢迎回来，' + (user.nickname || user.username) + '。');

        window.setTimeout(function () {
          submitting = false;
          showLoggedIn(session);
        }, 750);
      }, 550);
    });

    // 退出登录：清除 localStorage 中的会话，回到干净的登录表单。
    if (logoutButton) {
      logoutButton.addEventListener('click', function () {
        store.clearSession();
        window.location.href = 'login.html?loggedOut=1';
      });
    }

    // 刷新 / 重新打开页面时，如果已有会话，直接显示已登录状态。
    var existingSession = store.getSession();
    if (existingSession) {
      showLoggedIn(existingSession);
      return;
    }

    // 处理来自注册页或退出登录的跳转提示。
    var params = new URLSearchParams(window.location.search);
    if (params.get('registered') === '1') {
      var registeredName = params.get('username') || '';
      if (registeredName) {
        usernameInput.value = registeredName.slice(0, 16);
      }
      setBanner(banner, 'success', '注册成功，请使用新账号登录。');
    } else if (params.get('loggedOut') === '1') {
      setBanner(banner, 'info', '你已退出登录。');
    }

    // 正常状态下的按钮文案初始化（防止浏览器后退恢复旧的按钮状态）。
    if (submitLabel.textContent !== '登录') {
      submitLabel.textContent = '登录';
    }
  }

  /* ------------------------------------------------------------------------
     注册页
     ------------------------------------------------------------------------ */
  function initRegister() {
    var form = $('#register-form');
    if (!form) {
      return;
    }

    var banner = $('#register-banner');
    var usernameInput = $('#reg-username');
    var nicknameInput = $('#reg-nickname');
    var passwordInput = $('#reg-password');
    var confirmInput = $('#reg-confirm');
    var submitButton = $('#register-submit');
    var strength = $('#reg-strength');
    var strengthLabel = $('#reg-strength-label');
    var submitting = false;

    var STRENGTH_TEXT = [
      '密码强度：—',
      '密码强度：弱',
      '密码强度：一般',
      '密码强度：良好',
      '密码强度：强'
    ];

    /* ---- 校验规则（返回错误文案，空字符串代表通过） ---- */
    function validateUsername(value) {
      var trimmed = value.trim();
      if (!trimmed) {
        return '请输入用户名';
      }
      if (!/^[A-Za-z0-9_]{3,16}$/.test(trimmed)) {
        return '用户名需为 3–16 位字母、数字或下划线';
      }
      if (store.findUserByUsername(trimmed)) {
        return '该用户名已被注册，请换一个';
      }
      return '';
    }

    function validateNickname(value) {
      var trimmed = value.trim();
      var length = Array.from(trimmed).length;
      if (!trimmed) {
        return '请输入昵称';
      }
      if (length < 2 || length > 12) {
        return '昵称需为 2–12 个字符';
      }
      return '';
    }

    function validatePassword(value) {
      if (!value) {
        return '请输入密码';
      }
      // 允许字母、数字和常见英文符号（ASCII 可见字符），不允许空格。
      if (value.length < 6 || value.length > 20 || !/^[\x21-\x7E]+$/.test(value)) {
        return '密码需为 6–20 位字母、数字或符号，且不能包含空格';
      }
      return '';
    }

    function validateConfirm(value) {
      if (!value) {
        return '请再次输入密码';
      }
      if (value !== passwordInput.value) {
        return '两次输入的密码不一致，请重新确认';
      }
      return '';
    }

    var fields = [
      { input: usernameInput, validate: validateUsername },
      { input: nicknameInput, validate: validateNickname },
      { input: passwordInput, validate: validatePassword },
      { input: confirmInput, validate: validateConfirm }
    ];

    var confirmField = fields[3];

    function renderField(field) {
      var message = field.validate(field.input.value);
      setFieldError(field.input, message);
      return !message;
    }

    /* ---- 密码强度：长度 + 字符种类，4 级 ---- */
    function getStrengthLevel(value) {
      if (!value) {
        return 0;
      }
      var variety = 0;
      if (/[a-z]/.test(value)) {
        variety += 1;
      }
      if (/[A-Z]/.test(value)) {
        variety += 1;
      }
      if (/[0-9]/.test(value)) {
        variety += 1;
      }
      if (/[^A-Za-z0-9]/.test(value)) {
        variety += 1;
      }
      if (value.length >= 12 && variety >= 4) {
        return 4;
      }
      if (value.length >= 10 && variety >= 3) {
        return 4;
      }
      if (value.length >= 8 && variety >= 2) {
        return 3;
      }
      if (variety >= 2 || value.length >= 8) {
        return 2;
      }
      return 1;
    }

    function updateStrength() {
      var level = getStrengthLevel(passwordInput.value);
      strength.setAttribute('data-level', String(level));
      strengthLabel.textContent = STRENGTH_TEXT[level];
    }

    /* ---- 实时校验：失焦后 / 提交后，输入时即时更新 ---- */
    fields.forEach(function (field) {
      field.input.addEventListener('blur', function () {
        field.input.dataset.touched = 'true';
        renderField(field);
      });
      field.input.addEventListener('input', function () {
        var submitted = form.dataset.submitted === 'true';
        if (field.input.dataset.touched === 'true' || submitted) {
          renderField(field);
        }
        if (field.input === passwordInput) {
          updateStrength();
          // 密码变了，已确认过的确认密码也要重新比对。
          if (confirmInput.dataset.touched === 'true' || submitted) {
            renderField(confirmField);
          }
        }
      });
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (submitting) {
        return;
      }

      form.dataset.submitted = 'true';
      if (banner.getAttribute('data-type') === 'error') {
        setBanner(banner, 'info', '');
      }

      var firstInvalid = null;
      fields.forEach(function (field) {
        field.input.dataset.touched = 'true';
        var valid = renderField(field);
        if (!valid && !firstInvalid) {
          firstInvalid = field.input;
        }
      });

      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }

      submitting = true;
      setSubmitState(submitButton, 'loading', '正在创建账号…');
      var payload = {
        username: usernameInput.value.trim(),
        nickname: nicknameInput.value.trim(),
        password: passwordInput.value
      };

      window.setTimeout(function () {
        var result = store.createUser(payload);

        if (!result.ok) {
          submitting = false;
          setSubmitState(submitButton, 'idle', '创建账号');
          if (result.reason === 'duplicate') {
            setFieldError(usernameInput, '该用户名已被注册，请换一个');
            usernameInput.focus();
          } else {
            setBanner(
              banner,
              'error',
              '无法保存账号：浏览器本地存储不可用，请检查隐私设置后重试。'
            );
          }
          return;
        }

        setSubmitState(submitButton, 'success', '注册成功');
        setBanner(banner, 'success', '账号创建成功，正在前往登录…');

        // 带用户名回到登录页：登录页会显示成功提示并预填用户名。
        var loginUrl =
          'login.html?registered=1&username=' + encodeURIComponent(result.user.username);
        window.setTimeout(function () {
          window.location.href = loginUrl;
        }, 1000);
      }, 600);
    });
  }

  initLogin();
  initRegister();
})();
