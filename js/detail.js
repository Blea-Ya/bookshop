/**
 * 书循环 BookLoop · 书籍详情页 detail.html
 * ---------------------------------------------------------------------------
 * 通过 ?book=ID 从 js/data.js 读取教材：
 * - 封面图、成色与折扣、原价 / 售价、基本信息
 * - 卖家信息：按教材自己的 sellerId / sellerName 展示。种子数据固定卖家 Blea；
 *   注册用户上架的新教材卖家是上架时的登录用户，不会随当前登录账号变化。
 * - 留言区：示例留言 + 当前浏览器新发布的留言（localStorage 的 messages）
 * - 同课程相关推荐：优先同 courseId；若该课程只有这一本，则明确标注并回退到
 *   同学院同类 / 同类型教材，确保每个详情页都有可浏览的推荐。
 */
(function () {
  'use strict';

  var data = window.BookLoopData;
  var store = window.BookLoopStore;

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

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function pad2(number) {
    return String(number).padStart(2, '0');
  }

  function formatMessageTime(iso) {
    var date = new Date(iso);
    if (isNaN(date.getTime())) {
      return '';
    }
    return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate()) + ' ' + pad2(date.getHours()) + ':' + pad2(date.getMinutes());
  }

  var elements = {
    header: $('#detail-header'),
    menuToggle: $('#detail-menu-toggle'),
    nav: $('#detail-nav'),
    account: $('#detail-account'),
    content: $('#detail-content'),
    error: $('#detail-error'),
    breadcrumbCurrent: $('#detail-breadcrumb-current'),
    cover: $('#detail-cover'),
    status: $('#detail-status'),
    statusText: $('#detail-status-text'),
    category: $('#detail-category'),
    condition: $('#detail-condition'),
    conditionPrice: $('#detail-condition-price'),
    title: $('#detail-title'),
    author: $('#detail-author'),
    course: $('#detail-course'),
    price: $('#detail-price'),
    original: $('#detail-original'),
    discount: $('#detail-discount'),
    save: $('#detail-save'),
    buy: $('#detail-buy'),
    buyLabel: $('#detail-buy-label'),
    ownerNote: $('#detail-owner-note'),
    favoriteButton: $('#detail-favorite'),
    favoriteLabel: $('#detail-favorite-label'),
    sellerAvatar: $('#detail-seller-avatar'),
    sellerName: $('#detail-seller-name'),
    sellerCount: $('#detail-seller-count'),
    commentsCount: $('#comments-count'),
    commentList: $('#comment-list'),
    commentEmpty: $('#comment-empty'),
    commentForm: $('#comment-form'),
    commentAuthor: $('#comment-author'),
    commentIdentity: $('#comment-identity'),
    commentText: $('#comment-text'),
    commentCharCount: $('#comment-char-count'),
    commentError: $('#comment-error'),
    commentSubmit: $('#comment-submit'),
    relatedNote: $('#related-note'),
    relatedList: $('#related-list'),
    ask: $('.detail-ask'),
    toast: $('#detail-toast')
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
     顶栏：账户区 & 移动端菜单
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
          '<button class="home-user__logout" type="button" data-detail-logout aria-label="退出登录">退出</button>' +
        '</div>';
      var logoutButton = $('[data-detail-logout]', elements.account);
      if (logoutButton) {
        logoutButton.addEventListener('click', function () {
          if (store && typeof store.clearSession === 'function') {
            store.clearSession();
          }
          renderAccount();
          syncCommentIdentity();
          syncFavoriteButton();
          syncPurchaseAvailability();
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

  renderAccount();
  initMenu();

  /* ------------------------------------------------------------------------
     解析 ?book=ID
     ------------------------------------------------------------------------ */
  function showNotFound() {
    elements.content.hidden = true;
    elements.error.hidden = false;
    elements.breadcrumbCurrent.textContent = '教材不存在';
    document.title = '没有找到这本教材 · 书循环 BookLoop';
  }

  if (!data || !Array.isArray(data.books)) {
    showNotFound();
    return;
  }

  var params = new URLSearchParams(window.location.search);
  var bookId = String(params.get('book') || '').trim().toLowerCase();
  var book = null;
  for (var i = 0; i < data.books.length; i += 1) {
    if (data.books[i].id === bookId) {
      book = data.books[i];
      break;
    }
  }
  if (!book) {
    showNotFound();
    return;
  }

  /* ------------------------------------------------------------------------
     渲染教材信息
     ------------------------------------------------------------------------ */
  document.title = '《' + book.title + '》 · 教材详情 · 书循环 BookLoop';
  elements.breadcrumbCurrent.textContent = book.title;
  elements.cover.src = book.coverImage;
  elements.cover.alt = '《' + book.title + '》封面';
  var isOnSale = book.status === 'on-sale';
  elements.status.setAttribute('data-status', isOnSale ? 'on-sale' : 'sold');
  elements.statusText.textContent = isOnSale ? '在售' : '已售出';
  elements.category.textContent = book.categoryLabel;
  elements.condition.setAttribute('data-condition', book.condition);
  elements.condition.textContent = book.conditionLabel;
  elements.conditionPrice.setAttribute('data-condition', book.condition);
  elements.conditionPrice.textContent = book.conditionLabel;
  elements.title.textContent = book.title;
  elements.author.textContent = book.author;
  elements.course.textContent = book.collegeName + ' · ' + book.majorName + ' · ' + book.gradeName + ' · ' + book.courseName;
  elements.price.textContent = formatMoney(book.price);
  elements.original.textContent = formatMoney(book.originalPrice);
  elements.discount.textContent = book.discountText;
  elements.save.textContent = '省 ' + formatMoney(book.originalPrice - book.price);

  var sellerId = book.sellerId || 'blea';
  var sellerName = book.sellerName || 'Blea';
  elements.sellerName.textContent = sellerName;
  elements.sellerAvatar.textContent = Array.from(sellerName)[0] || 'B';
  elements.sellerCount.textContent = String(
    data.onSaleBooks.filter(function (item) {
      if (store && typeof store.getBookSellerKey === 'function') {
        return store.getBookSellerKey(item) === store.getBookSellerKey(book);
      }
      return (item.sellerId || 'blea') === sellerId;
    }).length
  );

  /* ------------------------------------------------------------------------
     购买权限：自己上架的教材不能购买（种子教材属于 Blea 账号）
     ------------------------------------------------------------------------ */
  function syncPurchaseAvailability() {
    if (!book || !elements.buy) {
      return;
    }
    var onSale = book.status === 'on-sale';
    var session = getSession();
    var isOwner = !!(onSale && session && store && typeof store.ownsBook === 'function' && store.ownsBook(book, session));
    if (!onSale) {
      elements.buy.removeAttribute('href');
      elements.buy.setAttribute('aria-disabled', 'true');
      elements.buy.removeAttribute('title');
      elements.buyLabel.textContent = '已售出';
      if (elements.ownerNote) {
        elements.ownerNote.hidden = true;
      }
      return;
    }
    if (isOwner) {
      elements.buy.removeAttribute('href');
      elements.buy.setAttribute('aria-disabled', 'true');
      elements.buy.title = '这是你上架的教材，不能向自己购买。';
      elements.buyLabel.textContent = '不能购买自己的教材';
      if (elements.ownerNote) {
        elements.ownerNote.hidden = false;
      }
      return;
    }
    elements.buy.href = 'pay.html?book=' + encodeURIComponent(book.id);
    elements.buy.removeAttribute('aria-disabled');
    elements.buy.removeAttribute('title');
    elements.buyLabel.textContent = '立即购买 ' + formatMoney(book.price);
    if (elements.ownerNote) {
      elements.ownerNote.hidden = true;
    }
  }
  syncPurchaseAvailability();

  /* ------------------------------------------------------------------------
     留言区
     ------------------------------------------------------------------------ */
  var SEED_MESSAGES = {
    b001: [
      {
        id: 'seed-b001-1',
        bookId: 'b001',
        author: '小林同学',
        text: '请问书里笔记多吗？重点章节有没有划线或便利贴？',
        createdAt: '2026-12-28T13:10:00+08:00'
      },
      {
        id: 'seed-b001-2',
        bookId: 'b001',
        author: 'Blea',
        role: 'seller',
        text: '有一小部分铅笔重点划线，书页没有缺页，介意的话可以再考虑一下～',
        createdAt: '2026-12-28T13:26:00+08:00'
      }
    ],
    b025: [
      {
        id: 'seed-b025-1',
        bookId: 'b025',
        author: '备考的小周',
        text: '请问真题册的答案部分是完整的吗？有几套已经写过了？',
        createdAt: '2026-12-28T21:05:00+08:00'
      },
      {
        id: 'seed-b025-2',
        bookId: 'b025',
        author: 'Blea',
        role: 'seller',
        text: '答案册完整，只做过前三套，后面都是空白的。',
        createdAt: '2026-12-28T21:20:00+08:00'
      }
    ],
    b031: [
      {
        id: 'seed-b031-1',
        bookId: 'b031',
        author: '文学系小陈',
        text: '请问《活着》是正版吗？封面和书角有明显的磨损吗？',
        createdAt: '2026-12-28T12:40:00+08:00'
      },
      {
        id: 'seed-b031-2',
        bookId: 'b031',
        author: 'Blea',
        role: 'seller',
        text: '是正版，书角有轻微磨损，内页干净无笔记。',
        createdAt: '2026-12-28T12:56:00+08:00'
      }
    ],
    b034: [
      {
        id: 'seed-b034-1',
        bookId: 'b034',
        author: '阿哲同学',
        text: '三体是三本全吗？外面的盒子还在不在？',
        createdAt: '2026-12-28T17:10:00+08:00'
      },
      {
        id: 'seed-b034-2',
        bookId: 'b034',
        author: 'Blea',
        role: 'seller',
        text: '三本齐全，外盒也还在，内页保存得很新。',
        createdAt: '2026-12-28T17:22:00+08:00'
      }
    ]
  };

  function getBookMessages() {
    var stored = store && typeof store.getMessages === 'function'
      ? store.getMessages().filter(function (message) {
          return message.bookId === book.id;
        })
      : [];
    var seeds = (SEED_MESSAGES[book.id] || []).slice();
    return seeds.concat(stored).sort(function (a, b) {
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });
  }

  function renderComments() {
    var messages = getBookMessages();
    elements.commentsCount.textContent = String(messages.length);
    elements.commentEmpty.hidden = messages.length !== 0;
    elements.commentList.hidden = messages.length === 0;
    elements.commentList.innerHTML = messages.map(function (message) {
      var isSeller = message.role === 'seller';
      var author = message.author || '匿名同学';
      var initial = Array.from(String(author).trim())[0] || '访';
      return (
        '<li class="comment-item' + (isSeller ? ' comment-item--seller' : '') + '">' +
          '<span class="comment-avatar" aria-hidden="true">' + escapeHTML(initial) + '</span>' +
          '<div class="comment-body">' +
            '<div class="comment-meta">' +
              '<span class="comment-author">' + escapeHTML(author) + '</span>' +
              (isSeller ? '<span class="comment-badge">卖家</span>' : '') +
              '<time class="comment-time" datetime="' + escapeHTML(message.createdAt || '') + '">' + escapeHTML(formatMessageTime(message.createdAt)) + '</time>' +
            '</div>' +
            '<p class="comment-text">' + escapeHTML(message.text) + '</p>' +
          '</div>' +
        '</li>'
      );
    }).join('');
  }

  function syncCommentIdentity() {
    var session = getSession();
    if (session) {
      var name = String(session.nickname || session.username || '同学').slice(0, 16);
      if (elements.commentAuthor) {
        elements.commentAuthor.value = name;
        elements.commentAuthor.readOnly = true;
        elements.commentAuthor.setAttribute('data-session-owned', 'true');
      }
      if (elements.commentIdentity) {
        elements.commentIdentity.textContent = '当前以「' + name + '」身份留言';
      }
    } else {
      if (elements.commentAuthor) {
        if (elements.commentAuthor.getAttribute('data-session-owned') === 'true') {
          elements.commentAuthor.value = '';
          elements.commentAuthor.removeAttribute('data-session-owned');
        }
        elements.commentAuthor.readOnly = false;
      }
      if (elements.commentIdentity) {
        elements.commentIdentity.textContent = '当前为访客留言（称呼可选）';
      }
    }
  }

  function updateCommentCounter() {
    var length = elements.commentText.value.length;
    elements.commentCharCount.textContent = length + ' / 200';
    elements.commentCharCount.classList.toggle('is-near-limit', length >= 180);
    if (!elements.commentError.hidden && elements.commentText.value.trim().length >= 2) {
      elements.commentError.hidden = true;
      elements.commentError.textContent = '';
    }
  }

  function showCommentError(message) {
    elements.commentError.textContent = message;
    elements.commentError.hidden = false;
  }

  if (elements.commentForm) {
    elements.commentText.addEventListener('input', updateCommentCounter);
    elements.commentForm.addEventListener('submit', function (event) {
      event.preventDefault();
      var text = elements.commentText.value.trim();
      if (text.length < 2) {
        showCommentError('留言至少写 2 个字。');
        elements.commentText.focus();
        return;
      }
      if (text.length > 200) {
        showCommentError('留言不能超过 200 个字。');
        elements.commentText.focus();
        return;
      }
      var session = getSession();
      var author = elements.commentAuthor ? String(elements.commentAuthor.value || '').trim().slice(0, 16) : '';
      if (!author && session) {
        author = String(session.nickname || session.username || '匿名同学').slice(0, 16);
      }
      if (!author) {
        author = '匿名同学';
      }
      var message = {
        id: 'msg-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7),
        bookId: book.id,
        author: author,
        text: text,
        createdAt: new Date().toISOString(),
        role: 'buyer'
      };
      var saved = store && typeof store.addMessage === 'function' ? store.addMessage(message) : null;
      if (!saved) {
        showCommentError('留言保存失败，请检查浏览器是否允许本地存储。');
        return;
      }
      elements.commentText.value = '';
      elements.commentCharCount.classList.remove('is-near-limit');
      elements.commentError.hidden = true;
      elements.commentError.textContent = '';
      updateCommentCounter();
      renderComments();
      showToast('留言已发布。');
      elements.commentText.focus();
    });
  }

  /* ------------------------------------------------------------------------
     同课程相关推荐
     ------------------------------------------------------------------------ */
  function relatedTimeDesc(a, b) {
    return new Date(b.listedAt).getTime() - new Date(a.listedAt).getTime();
  }

  function sortRecommended(list) {
    return list.slice().sort(function (a, b) {
      var aRank = a.recommended ? a.recommendRank || 99 : 999;
      var bRank = b.recommended ? b.recommendRank || 99 : 999;
      if (aRank !== bRank) {
        return aRank - bRank;
      }
      return relatedTimeDesc(a, b) || a.id.localeCompare(b.id);
    });
  }

  function getRelated(book) {
    var onSale = data.onSaleBooks;
    var exact = onSale.filter(function (item) {
      return item.id !== book.id && item.courseId === book.courseId;
    });
    if (exact.length) {
      return {
        mode: 'exact',
        note: '同课程 · 《' + book.courseName + '》还有 ' + exact.length + ' 本在售教材',
        list: sortRecommended(exact)
      };
    }
    var sameCollege = onSale.filter(function (item) {
      return item.id !== book.id && item.collegeId === book.collegeId && item.category === book.category;
    });
    if (sameCollege.length) {
      return {
        mode: 'fallback',
        note: '本课程暂无其他在售教材，以下为' + book.collegeName + '的同类型教材。',
        list: sortRecommended(sameCollege)
      };
    }
    var sameCategory = onSale.filter(function (item) {
      return item.id !== book.id && item.category === book.category;
    });
    return {
      mode: 'fallback',
      note: '本课程暂无其他在售教材，以下为同类型在售教材。',
      list: sortRecommended(sameCategory)
    };
  }

  function renderRelatedCard(item) {
    var url = 'detail.html?book=' + encodeURIComponent(item.id);
    return (
      '<article class="related-card" data-related-id="' + escapeHTML(item.id) + '">' +
        '<a class="related-cover-link" href="' + url + '" aria-label="查看《' + escapeHTML(item.title) + '》详情">' +
          '<img class="related-cover" src="' + escapeHTML(item.coverImage) + '" alt="《' + escapeHTML(item.title) + '》封面" width="62" height="83" decoding="async">' +
        '</a>' +
        '<div class="related-info">' +
          '<div class="related-tags">' +
            '<span class="condition-tag" data-condition="' + escapeHTML(item.condition) + '">' + escapeHTML(item.conditionLabel) + '</span>' +
            '<span class="related-course">' + escapeHTML(item.courseName) + '</span>' +
          '</div>' +
          '<h3 class="related-title"><a href="' + url + '">' + escapeHTML(item.title) + '</a></h3>' +
          '<p class="related-meta">' + escapeHTML(item.author) + ' · ' + escapeHTML(item.collegeName) + '</p>' +
          '<div class="related-price-row">' +
            '<span class="related-price">' + formatMoney(item.price) + '</span>' +
            '<del class="related-original" aria-label="原价 ' + formatMoney(item.originalPrice) + '">' + formatMoney(item.originalPrice) + '</del>' +
            '<span class="discount-chip related-discount">' + escapeHTML(item.discountText) + '</span>' +
          '</div>' +
        '</div>' +
      '</article>'
    );
  }

  function renderRelated() {
    var related = getRelated(book);
    elements.relatedNote.textContent = related.note;
    elements.relatedNote.setAttribute('data-mode', related.mode);
    if (!related.list.length) {
      elements.relatedList.innerHTML = '<p class="related-empty">暂时没有其他在售教材可以推荐。</p>';
      return;
    }
    elements.relatedList.innerHTML = related.list.map(renderRelatedCard).join('');
  }

  /* ------------------------------------------------------------------------
     收藏：登录用户可收藏 / 取消收藏，数据保存在 localStorage，按账号隔离
     ------------------------------------------------------------------------ */
  function syncFavoriteButton() {
    if (!elements.favoriteButton) {
      return;
    }
    var session = getSession();
    var active = !!(session && store && typeof store.isFavorite === 'function' && store.isFavorite(session.username, book.id));
    elements.favoriteButton.setAttribute('aria-pressed', active ? 'true' : 'false');
    if (elements.favoriteLabel) {
      elements.favoriteLabel.textContent = active ? '已收藏' : '收藏';
    }
    elements.favoriteButton.setAttribute('aria-label', active ? '取消收藏《' + book.title + '》' : '收藏《' + book.title + '》');
    elements.favoriteButton.title = session ? (active ? '点击取消收藏' : '加入我的收藏') : '登录后可收藏';
  }

  if (elements.favoriteButton) {
    elements.favoriteButton.addEventListener('click', function () {
      var session = getSession();
      if (!session) {
        showToast('请先登录后再收藏教材。');
        return;
      }
      if (!store || typeof store.toggleFavorite !== 'function') {
        showToast('收藏功能暂时不可用。');
        return;
      }
      var result = store.toggleFavorite(session.username, book.id);
      if (!result.ok) {
        showToast('收藏失败，请检查浏览器本地存储。');
        return;
      }
      syncFavoriteButton();
      showToast(result.favorited ? '已加入收藏，可在个人中心查看。' : '已取消收藏。');
    });
  }

  /* ------------------------------------------------------------------------
     启动
     ------------------------------------------------------------------------ */
  syncCommentIdentity();
  updateCommentCounter();
  renderComments();
  renderRelated();
  syncFavoriteButton();

  if (elements.ask) {
    elements.ask.addEventListener('click', function () {
      window.setTimeout(function () {
        elements.commentText.focus({ preventScroll: true });
      }, prefersReducedMotion() ? 0 : 320);
    });
  }
})();
