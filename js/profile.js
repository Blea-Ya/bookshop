/**
 * 书循环 BookLoop · 个人中心 profile.html
 * ---------------------------------------------------------------------------
 * 1. 我的在售：当前账号拥有的在售教材。普通用户是 sellerId = 'user:' + 用户名；
 *    Blea 账号同时拥有 36 本在售种子教材和自己后续上架的教材
 * 2. 我的收藏：localStorage 的 favorites，按当前登录用户名隔离
 * 3. 成交记录：orders 中当前用户有效买入或卖出的演示成交（不包含自购，旧自购订单会被清理）
 * 4. 个人信息：姓名 / 性别 / 头像 / 联系方式 / 邮箱 / 手机号，可编辑并校验
 * 未登录只展示登录提示；所有数据只保存在当前浏览器。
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

  function formatMoney(value) {
    return '¥' + Number(value).toFixed(2);
  }

  function pad2(number) {
    return String(number).padStart(2, '0');
  }

  function formatDateTime(iso) {
    var date = new Date(iso);
    if (isNaN(date.getTime())) {
      return '—';
    }
    return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate()) + ' ' + pad2(date.getHours()) + ':' + pad2(date.getMinutes());
  }

  function formatDate(iso) {
    var date = new Date(iso);
    if (isNaN(date.getTime())) {
      return '—';
    }
    return date.getFullYear() + '.' + pad2(date.getMonth() + 1) + '.' + pad2(date.getDate());
  }

  function normalizeUsername(value) {
    return String(value === undefined || value === null ? '' : value).trim().toLowerCase();
  }

  var elements = {
    header: $('#profile-header'),
    menuToggle: $('#profile-menu-toggle'),
    nav: $('#profile-nav-site'),
    account: $('#profile-account'),
    gate: $('#profile-gate'),
    app: $('#profile-app'),
    heroAvatar: $('#profile-hero-avatar'),
    heroName: $('#profile-hero-name'),
    heroUsername: $('#profile-hero-username'),
    heroRole: $('#profile-hero-role'),
    statSelling: $('#profile-stat-selling'),
    statFavorites: $('#profile-stat-favorites'),
    statOrders: $('#profile-stat-orders'),
    navSellingCount: $('#profile-nav-selling-count'),
    navFavoritesCount: $('#profile-nav-favorites-count'),
    navOrdersCount: $('#profile-nav-orders-count'),
    tablist: $('.profile-nav'),
    tabs: $all('[data-profile-tab]'),
    panels: $all('[data-profile-panel]'),
    sellingList: $('#profile-selling-list'),
    sellingLead: $('#profile-selling-lead'),
    sellingSummary: $('#profile-selling-summary'),
    sellingPagination: $('#profile-selling-pagination'),
    favoritesList: $('#profile-favorites-list'),
    ordersList: $('#profile-orders-list'),
    infoForm: $('#profile-info-form'),
    name: $('#profile-name'),
    gender: $('#profile-gender'),
    contact: $('#profile-contact'),
    email: $('#profile-email'),
    phone: $('#profile-phone'),
    username: $('#profile-username'),
    avatarPreview: $('#profile-avatar-preview'),
    avatarInput: $('#profile-avatar-input'),
    avatarClear: $('#profile-avatar-clear'),
    avatarFeedback: $('#profile-avatar-feedback'),
    save: $('#profile-save'),
    infoStatus: $('#profile-info-status'),
    toast: $('#profile-toast')
  };

  function getPanel(name) {
    return document.getElementById('profile-panel-' + name);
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
    }, 2600);
  }

  function getSession() {
    return store.getSession();
  }

  /* ------------------------------------------------------------------------
     顶栏账户区 & 菜单
     ------------------------------------------------------------------------ */
  function renderAccount() {
    if (!elements.account) {
      return;
    }
    var session = getSession();
    if (session) {
      var stored = store.getProfile(session.username);
      var displayName = String((stored && stored.name) || session.nickname || session.username || '同学');
      var avatar = stored && stored.avatar ? String(stored.avatar) : '';
      var initial = Array.from(displayName.trim())[0] || '书';
      var avatarHTML = avatar
        ? '<span class="home-user__avatar home-user__avatar--image" aria-hidden="true"><img src="' + escapeHTML(avatar) + '" alt=""></span>'
        : '<span class="home-user__avatar" aria-hidden="true">' + escapeHTML(initial) + '</span>';
      elements.account.innerHTML =
        '<div class="home-user">' +
          avatarHTML +
          '<span class="home-user__name">' + escapeHTML(displayName) + '</span>' +
          '<button class="home-user__logout" type="button" data-profile-logout aria-label="退出登录">退出</button>' +
        '</div>';
      var logoutButton = $('[data-profile-logout]', elements.account);
      if (logoutButton) {
        logoutButton.addEventListener('click', function () {
          store.clearSession();
          renderAccount();
          handleAuthChange();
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
      if (event.target.closest && event.target.closest('a')) {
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
     当前账号数据
     ------------------------------------------------------------------------ */
  var profile = null;
  var currentAvatar = '';
  var activeTab = 'selling';
  var LISTINGS_PER_PAGE = 6;
  var listingPage = 1;

  function defaultProfile(session) {
    return {
      username: normalizeUsername(session.username),
      name: session.nickname || session.username,
      gender: '',
      avatar: '',
      contact: '',
      email: '',
      phone: ''
    };
  }

  function getMyListings(session) {
    return data.onSaleBooks.filter(function (book) {
      return store.ownsBook(book, session);
    }).sort(function (a, b) {
      return new Date(b.listedAt).getTime() - new Date(a.listedAt).getTime();
    });
  }

  function getMyFavorites(session) {
    var records = store.getFavorites(session.username);
    return records.map(function (record) {
      var book = data.books.find(function (item) {
        return item.id === record.bookId;
      });
      return book ? { book: book, createdAt: record.createdAt } : null;
    }).filter(Boolean);
  }

  function getMyOrders(session) {
    var accountKey = store.getAccountSellerKey(session);
    var currentNames = [session.nickname, session.username, profile && profile.name].filter(Boolean);
    return store.getOrders().map(function (order) {
      if (order.status !== 'paid') {
        return null;
      }
      var buyerKey = store.getOrderBuyerKey(order);
      var legacyBuyer = !order.buyerId && currentNames.indexOf(order.buyer) !== -1;
      var isBuyer = (!!buyerKey && buyerKey === accountKey) || legacyBuyer;
      var isSeller = store.isSellerOfOrder(order, session);
      if (!isBuyer && !isSeller) {
        return null;
      }
      return {
        order: order,
        isBuyer: isBuyer,
        isSeller: isSeller
      };
    }).filter(Boolean).sort(function (a, b) {
      return new Date(b.order.paidAt).getTime() - new Date(a.order.paidAt).getTime();
    });
  }

  /* ------------------------------------------------------------------------
     轮廓 & 数据概览
     ------------------------------------------------------------------------ */
  function setAvatar(element, profileValue, fallbackName) {
    if (!element) {
      return;
    }
    if (profileValue.avatar) {
      element.innerHTML = '<img src="' + escapeHTML(profileValue.avatar) + '" alt="">';
    } else {
      element.textContent = Array.from(String(profileValue.name || fallbackName || '书').trim())[0] || '书';
    }
  }

  function renderIdentity(session) {
    setAvatar(elements.heroAvatar, profile, session.nickname || session.username);
    elements.heroName.textContent = profile.name || session.nickname || session.username;
    elements.heroUsername.textContent = '@' + session.username;
    elements.heroRole.textContent = session.role === 'admin' ? '管理员' : '普通用户';
  }

  /* ------------------------------------------------------------------------
     我的在售 / 我的收藏 / 成交记录
     ------------------------------------------------------------------------ */
  var EMPTY_ICON = {
    selling: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5v-16Z"></path><path d="M4 19a2.5 2.5 0 0 1 2.5-2.5H20"></path></svg>',
    favorites: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 4h11a1.5 1.5 0 0 1 1.5 1.5V21l-7-4-7 4V5.5A1.5 1.5 0 0 1 6.5 4Z"></path></svg>',
    orders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z"></path><path d="M9 8h6M9 12h6"></path></svg>'
  };

  function emptyState(kind, title, text, actionsHTML) {
    return (
      '<div class="profile-empty">' +
        '<span class="profile-empty__icon" aria-hidden="true">' + EMPTY_ICON[kind] + '</span>' +
        '<h3 class="profile-empty__title">' + escapeHTML(title) + '</h3>' +
        '<p class="profile-empty__text">' + escapeHTML(text) + '</p>' +
        (actionsHTML ? '<div class="profile-empty__actions">' + actionsHTML + '</div>' : '') +
      '</div>'
    );
  }

  function bookRow(book, mode) {
    var url = 'detail.html?book=' + encodeURIComponent(book.id);
    var status = book.status === 'on-sale'
      ? '<span class="profile-badge">在售</span>'
      : '<span class="profile-badge profile-badge--warn">已售出</span>';
    var sideLeft = mode === 'selling'
      ? '<time datetime="' + escapeHTML(book.listedAt || '') + '">上架 ' + escapeHTML(formatDate(book.listedAt)) + '</time>'
      : '<span>收藏的教材</span>';
    return (
      '<article class="profile-item" data-book-id="' + escapeHTML(book.id) + '">' +
        '<a class="profile-item__cover" href="' + url + '" aria-label="查看《' + escapeHTML(book.title) + '》详情">' +
          '<img src="' + escapeHTML(book.coverImage) + '" alt="《' + escapeHTML(book.title) + '》封面" width="64" height="85" decoding="async">' +
        '</a>' +
        '<div class="profile-item__body">' +
          '<div class="profile-item__tags">' +
            status +
            '<span class="condition-tag" data-condition="' + escapeHTML(book.condition) + '">' + escapeHTML(book.conditionLabel) + '</span>' +
          '</div>' +
          '<h3 class="profile-item__title"><a href="' + url + '">' + escapeHTML(book.title) + '</a></h3>' +
          '<p class="profile-item__meta">' + escapeHTML(book.author + ' · ' + book.collegeName + ' · ' + book.courseName) + '</p>' +
          '<div class="profile-item__price">' +
            '<strong>' + formatMoney(book.price) + '</strong>' +
            '<del>' + formatMoney(book.originalPrice) + '</del>' +
            '<span class="discount-chip">' + escapeHTML(book.discountText) + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="profile-item__side">' +
          sideLeft +
          '<a class="profile-item__link" href="' + url + '">查看详情 →</a>' +
        '</div>' +
      '</article>'
    );
  }

  function renderSellingPagination(total, totalPages) {
    var pagination = elements.sellingPagination;
    var summary = elements.sellingSummary;
    if (!pagination || !summary) {
      return;
    }
    if (total === 0) {
      summary.hidden = true;
      summary.textContent = '';
      pagination.hidden = true;
      pagination.innerHTML = '';
      return;
    }
    summary.hidden = false;
    summary.textContent = totalPages > 1
      ? '第 ' + listingPage + ' / ' + totalPages + ' 页 · 每页 ' + LISTINGS_PER_PAGE + ' 本 · 共 ' + total + ' 本在售教材'
      : '共 ' + total + ' 本在售教材 · 每页最多展示 ' + LISTINGS_PER_PAGE + ' 本';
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
    var html =
      '<button class="shelf-page shelf-page--nav" type="button" data-listing-page="' + (listingPage - 1) + '" aria-label="我的在售上一页"' +
        (listingPage === 1 ? ' disabled' : '') + '>' + arrowLeft + '<span class="shelf-page__text">上一页</span></button>';
    for (var page = 1; page <= totalPages; page += 1) {
      var current = page === listingPage;
      html +=
        '<button class="shelf-page" type="button" data-listing-page="' + page + '"' +
          (current ? ' aria-current="page"' : '') +
          ' aria-label="我的在售第 ' + page + ' 页' + (current ? '，当前页' : '') + '">' + page + '</button>';
    }
    html +=
      '<button class="shelf-page shelf-page--nav" type="button" data-listing-page="' + (listingPage + 1) + '" aria-label="我的在售下一页"' +
        (listingPage === totalPages ? ' disabled' : '') + '><span class="shelf-page__text">下一页</span>' + arrowRight + '</button>';
    pagination.innerHTML = html;
    pagination.hidden = false;
  }

  function renderSelling(session) {
    var listings = getMyListings(session);
    if (elements.sellingLead) {
      elements.sellingLead.textContent = store.getAccountSellerKey(session) === 'blea'
        ? '这里显示属于 Blea 的全部在售教材，包括原有的种子教材和之后由 Blea 账号发布的教材。'
        : '这里只显示由当前账号上架的教材，其他用户或 Blea 的教材不会出现在这里。';
    }
    var total = listings.length;
    var totalPages = Math.ceil(total / LISTINGS_PER_PAGE);
    if (totalPages === 0) {
      listingPage = 1;
    } else if (listingPage > totalPages) {
      listingPage = totalPages;
    } else if (listingPage < 1) {
      listingPage = 1;
    }
    var start = (listingPage - 1) * LISTINGS_PER_PAGE;
    var visible = listings.slice(start, start + LISTINGS_PER_PAGE);
    elements.sellingList.innerHTML = total
      ? visible.map(function (book) { return bookRow(book, 'selling'); }).join('')
      : emptyState(
          'selling',
          '还没有在售教材',
          '发布一本闲置教材后，它会出现在这里，并成为你的卖家信息。',
          '<a class="btn btn--primary" href="publish.html">去发布教材</a>'
        );
    renderSellingPagination(total, totalPages);
    return total;
  }

  if (elements.sellingPagination) {
    elements.sellingPagination.addEventListener('click', function (event) {
      var button = event.target.closest ? event.target.closest('button[data-listing-page]') : null;
      if (!button || button.disabled) {
        return;
      }
      var targetPage = Number(button.getAttribute('data-listing-page'));
      var session = getSession();
      if (!session || !isFinite(targetPage) || targetPage === listingPage) {
        return;
      }
      listingPage = targetPage;
      renderSelling(session);
      var currentButton = elements.sellingPagination.querySelector('[aria-current="page"]');
      if (currentButton) {
        currentButton.focus({ preventScroll: true });
      }
      var panel = getPanel('selling');
      if (panel && typeof panel.scrollIntoView === 'function') {
        panel.scrollIntoView({ block: 'start', behavior: 'auto' });
      }
    });
  }

  function renderFavorites(session) {
    var favorites = getMyFavorites(session);
    elements.favoritesList.innerHTML = favorites.length
      ? favorites.map(function (entry) { return bookRow(entry.book, 'favorite'); }).join('')
      : emptyState(
          'favorites',
          '还没有收藏教材',
          '在教材详情页点击「收藏」，就能在这里快速找到它。',
          '<a class="btn btn--primary" href="index.html#books">去逛逛在售教材</a>'
        );
    return favorites.length;
  }

  function orderRow(entry) {
    var order = entry.order;
    var book = data.books.find(function (item) { return item.id === order.bookId; });
    var url = 'detail.html?book=' + encodeURIComponent(order.bookId);
    var roleBadges = '';
    if (entry.isBuyer) {
      roleBadges += '<span class="profile-badge profile-badge--buy">我买到的</span>';
    }
    if (entry.isSeller) {
      roleBadges += '<span class="profile-badge profile-badge--sell">我卖出的</span>';
    }
    var counterpart = entry.isBuyer ? '卖家 ' + (order.seller || 'Blea') : '买家 ' + (order.buyer || '访客');
    return (
      '<article class="profile-item profile-order" data-order-id="' + escapeHTML(order.id) + '" data-book-id="' + escapeHTML(order.bookId) + '">' +
        '<a class="profile-item__cover" href="' + url + '" aria-label="查看《' + escapeHTML(order.title) + '》详情">' +
          '<img src="' + escapeHTML(order.coverImage || (book && book.coverImage) || 'assets/covers/user-placeholder.svg') + '" alt="《' + escapeHTML(order.title) + '》封面" width="64" height="85" decoding="async">' +
        '</a>' +
        '<div class="profile-item__body">' +
          '<div class="profile-item__tags">' +
            roleBadges +
            '<span class="profile-badge">已支付</span>' +
          '</div>' +
          '<h3 class="profile-item__title"><a href="' + url + '">' + escapeHTML(order.title) + '</a></h3>' +
          '<p class="profile-item__meta">交易对方：' + escapeHTML(counterpart) + ' · ' + escapeHTML(order.conditionLabel || '') + '</p>' +
          '<div class="profile-item__price"><strong>' + formatMoney(order.amount) + '</strong></div>' +
          '<p class="order-no">订单号 ' + escapeHTML(order.id) + '</p>' +
        '</div>' +
        '<div class="profile-item__side">' +
          '<time datetime="' + escapeHTML(order.paidAt || '') + '">' + escapeHTML(formatDateTime(order.paidAt)) + '</time>' +
          '<a class="profile-item__link" href="' + url + '">查看教材 →</a>' +
        '</div>' +
      '</article>'
    );
  }

  function renderOrders(session) {
    var orders = getMyOrders(session);
    elements.ordersList.innerHTML = orders.length
      ? orders.map(orderRow).join('')
      : emptyState(
          'orders',
          '还没有成交记录',
          '完成一次演示购买，或有人买下你发布的教材后，成交记录会出现在这里。',
          '<a class="btn btn--primary" href="index.html#books">去逛逛在售教材</a>'
        );
    return orders.length;
  }

  function updateCounts(sellingCount, favoritesCount, ordersCount) {
    elements.statSelling.textContent = String(sellingCount);
    elements.statFavorites.textContent = String(favoritesCount);
    elements.statOrders.textContent = String(ordersCount);
    elements.navSellingCount.textContent = String(sellingCount);
    elements.navFavoritesCount.textContent = String(favoritesCount);
    elements.navOrdersCount.textContent = String(ordersCount);
  }

  /* ------------------------------------------------------------------------
     Tabs
     ------------------------------------------------------------------------ */
  function activateTab(name, focusTab) {
    if (!getPanel(name)) {
      name = 'selling';
    }
    activeTab = name;
    elements.tabs.forEach(function (tab) {
      var active = tab.getAttribute('data-profile-tab') === name;
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
      tab.tabIndex = active ? 0 : -1;
      if (active && focusTab) {
        tab.focus();
      }
    });
    elements.panels.forEach(function (panel) {
      panel.hidden = panel.id !== 'profile-panel-' + name;
    });
    try {
      window.history.replaceState(null, '', '#' + name);
    } catch (error) {
      // 某些环境可能禁用 history；标签切换本身不受影响。
    }
  }

  elements.tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      activateTab(tab.getAttribute('data-profile-tab'));
    });
  });

  elements.tablist.addEventListener('keydown', function (event) {
    var keys = ['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft', 'Home', 'End'];
    if (keys.indexOf(event.key) === -1) {
      return;
    }
    event.preventDefault();
    var index = elements.tabs.indexOf(document.activeElement);
    if (index === -1) {
      index = 0;
    }
    var next = index;
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      next = (index + 1) % elements.tabs.length;
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      next = (index - 1 + elements.tabs.length) % elements.tabs.length;
    } else if (event.key === 'Home') {
      next = 0;
    } else if (event.key === 'End') {
      next = elements.tabs.length - 1;
    }
    activateTab(elements.tabs[next].getAttribute('data-profile-tab'), true);
  });

  window.addEventListener('hashchange', function () {
    if (!getSession()) {
      return;
    }
    var name = window.location.hash.replace('#', '');
    if (['selling', 'favorites', 'orders', 'info'].indexOf(name) !== -1) {
      activateTab(name);
    }
  });

  /* ------------------------------------------------------------------------
     个人信息表单
     ------------------------------------------------------------------------ */
  function renderAvatarPreview() {
    if (currentAvatar) {
      elements.avatarPreview.innerHTML = '<img src="' + escapeHTML(currentAvatar) + '" alt="">';
    } else {
      var name = elements.name.value || (profile && profile.name) || '书';
      elements.avatarPreview.textContent = Array.from(String(name).trim())[0] || '书';
    }
    elements.avatarClear.hidden = !currentAvatar;
  }

  function setAvatarFeedback(message, state) {
    elements.avatarFeedback.textContent = message || '';
    if (state === 'error') {
      elements.avatarFeedback.setAttribute('data-state', 'error');
    } else {
      elements.avatarFeedback.removeAttribute('data-state');
    }
  }

  function setInfoStatus(message, state) {
    if (!message) {
      elements.infoStatus.hidden = true;
      elements.infoStatus.textContent = '';
      elements.infoStatus.removeAttribute('data-state');
      return;
    }
    elements.infoStatus.textContent = message;
    elements.infoStatus.hidden = false;
    elements.infoStatus.setAttribute('data-state', state || '');
  }

  function fillInfoForm() {
    elements.name.value = profile.name || '';
    elements.gender.value = profile.gender || '';
    elements.contact.value = profile.contact || '';
    elements.email.value = profile.email || '';
    elements.phone.value = profile.phone || '';
    elements.username.value = getSession() ? getSession().username : '';
    currentAvatar = profile.avatar || '';
    elements.avatarInput.value = '';
    setAvatarFeedback('');
    setInfoStatus('');
    setFieldErrorClear(elements.name);
    setFieldErrorClear(elements.contact);
    setFieldErrorClear(elements.email);
    setFieldErrorClear(elements.phone);
    renderAvatarPreview();
  }

  function setFieldError(field, message) {
    field.setAttribute('aria-invalid', 'true');
    var error = document.getElementById(field.id + '-error');
    if (error) {
      error.textContent = message;
      error.hidden = false;
    }
  }

  function setFieldErrorClear(field) {
    field.removeAttribute('aria-invalid');
    var error = document.getElementById(field.id + '-error');
    if (error) {
      error.textContent = '';
      error.hidden = true;
    }
  }

  function validateProfileForm() {
    [elements.name, elements.contact, elements.email, elements.phone].forEach(setFieldErrorClear);
    var invalid = [];
    function fail(field, message) {
      setFieldError(field, message);
      invalid.push(field);
    }
    var name = elements.name.value.trim();
    if (name.length < 2) {
      fail(elements.name, '姓名至少写 2 个字。');
    } else if (name.length > 20) {
      fail(elements.name, '姓名不能超过 20 个字。');
    }
    var contact = elements.contact.value.trim();
    if (contact.length > 40) {
      fail(elements.contact, '联系方式不能超过 40 个字符。');
    }
    var email = elements.email.value.trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      fail(elements.email, '邮箱格式不正确，请检查后重试。');
    }
    var phone = elements.phone.value.trim();
    if (phone && !/^1[3-9]\d{9}$/.test(phone)) {
      fail(elements.phone, '请输入 11 位有效手机号。');
    }
    return invalid;
  }

  function resizeAvatar(file, callback) {
    var reader = new FileReader();
    reader.onload = function () {
      var image = new Image();
      image.onload = function () {
        try {
          var size = 160;
          var canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          var context = canvas.getContext('2d');
          context.fillStyle = '#171a2b';
          context.fillRect(0, 0, size, size);
          var side = Math.min(image.naturalWidth || image.width, image.naturalHeight || image.height);
          var sx = ((image.naturalWidth || image.width) - side) / 2;
          var sy = ((image.naturalHeight || image.height) - side) / 2;
          context.drawImage(image, sx, sy, side, side, 0, 0, size, size);
          callback(null, canvas.toDataURL('image/jpeg', 0.82));
        } catch (error) {
          callback('头像处理失败，请换一张图片重试。');
        }
      };
      image.onerror = function () {
        callback('图片读取失败，请换一张图片重试。');
      };
      image.src = reader.result;
    };
    reader.onerror = function () {
      callback('图片读取失败，请换一张图片重试。');
    };
    reader.readAsDataURL(file);
  }

  if (elements.avatarInput) {
    elements.avatarInput.addEventListener('change', function () {
      var file = elements.avatarInput.files && elements.avatarInput.files[0];
      if (!file) {
        return;
      }
      if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) {
        setAvatarFeedback('请选择 JPG / PNG / WEBP / GIF 图片。', 'error');
        elements.avatarInput.value = '';
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        setAvatarFeedback('图片不能超过 2MB，请压缩后重试。', 'error');
        elements.avatarInput.value = '';
        return;
      }
      setAvatarFeedback('正在处理图片…');
      resizeAvatar(file, function (error, dataUrl) {
        if (error) {
          setAvatarFeedback(error, 'error');
          return;
        }
        currentAvatar = dataUrl;
        renderAvatarPreview();
        setAvatarFeedback('新头像已准备好，点击「保存个人信息」后生效。');
      });
    });
  }

  if (elements.avatarClear) {
    elements.avatarClear.addEventListener('click', function () {
      currentAvatar = '';
      elements.avatarInput.value = '';
      renderAvatarPreview();
      setAvatarFeedback('已恢复默认头像，点击「保存个人信息」后生效。');
    });
  }

  if (elements.name) {
    elements.name.addEventListener('input', function () {
      setFieldErrorClear(elements.name);
      if (!currentAvatar) {
        renderAvatarPreview();
      }
      if (elements.infoStatus.getAttribute('data-state') === 'error') {
        setInfoStatus('');
      }
    });
  }
  [elements.contact, elements.email, elements.phone].forEach(function (field) {
    if (!field) {
      return;
    }
    field.addEventListener('input', function () {
      setFieldErrorClear(field);
      if (elements.infoStatus.getAttribute('data-state') === 'error') {
        setInfoStatus('');
      }
    });
  });

  if (elements.infoForm) {
    elements.infoForm.addEventListener('submit', function (event) {
      event.preventDefault();
      var session = getSession();
      if (!session) {
        handleAuthChange();
        return;
      }
      var invalid = validateProfileForm();
      if (invalid.length) {
        setInfoStatus('还有 ' + invalid.length + ' 项信息需要检查，请查看标红的输入框。', 'error');
        invalid[0].focus();
        return;
      }
      elements.save.disabled = true;
      elements.save.textContent = '正在保存…';
      setInfoStatus('正在保存个人信息…', 'loading');
      window.setTimeout(function () {
        var result = store.saveProfile(session.username, {
          name: elements.name.value.trim(),
          gender: elements.gender.value,
          avatar: currentAvatar,
          contact: elements.contact.value.trim(),
          email: elements.email.value.trim(),
          phone: elements.phone.value.trim()
        });
        elements.save.disabled = false;
        elements.save.textContent = '保存个人信息';
        if (!result || !result.ok) {
          setInfoStatus(result && result.reason === 'storage' ? '保存失败：浏览器本地存储不可用或已满。' : '保存失败，请检查填写的信息。', 'error');
          return;
        }
        profile = result.profile;
        currentAvatar = profile.avatar || '';
        renderAccount();
        renderIdentity(getSession());
        renderAvatarPreview();
        setAvatarFeedback('');
        setInfoStatus('个人信息已保存，姓名与头像已更新。', 'success');
        showToast('个人信息已保存。');
      }, 180);
    });
  }

  /* ------------------------------------------------------------------------
     登录状态
     ------------------------------------------------------------------------ */
  function handleAuthChange() {
    var session = getSession();
    listingPage = 1;
    if (!session) {
      profile = null;
      elements.gate.hidden = false;
      elements.app.hidden = true;
      return;
    }
    elements.gate.hidden = true;
    elements.app.hidden = false;
    profile = store.getProfile(session.username) || defaultProfile(session);
    renderIdentity(session);
    var sellingCount = renderSelling(session);
    var favoritesCount = renderFavorites(session);
    var ordersCount = renderOrders(session);
    updateCounts(sellingCount, favoritesCount, ordersCount);
    fillInfoForm();
    var hashTab = window.location.hash.replace('#', '');
    activateTab(['selling', 'favorites', 'orders', 'info'].indexOf(hashTab) !== -1 ? hashTab : activeTab);
  }

  /* ------------------------------------------------------------------------
     启动
     ------------------------------------------------------------------------ */
  renderAccount();
  initMenu();
  handleAuthChange();
})();
