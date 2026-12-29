/**
 * 书循环 BookLoop · 书籍卡片公共渲染（首页 / 筛选列表页共用）
 * ---------------------------------------------------------------------------
 * 传入 js/data.js 里整理后的 book 对象，返回卡片 HTML 字符串：
 * - 真实书封 <img>（本地 assets/covers/ID.jpg）
 * - 课程名 / 成色标签 / 书名 / 学院·专业·年级 / 售价·原价·折扣
 * - 右下角「购买」链接，跳转 pay.html?book=ID；当前登录用户自己的教材显示「自己的」且不可购买
 */
(function (global) {
  'use strict';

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

  function renderBookCover(book) {
    return (
      '<div class="book-cover">' +
      '<a class="book-cover__link" href="detail.html?book=' + encodeURIComponent(book.id) + '" aria-label="查看《' + escapeHTML(book.title) + '》详情" title="查看教材详情">' +
        '<img class="book-cover__image" src="' + escapeHTML(book.coverImage) + '" alt="《' + escapeHTML(book.title) + '》封面" width="104" height="138" decoding="async">' +
      '</a>' +
      '</div>'
    );
  }

  function renderBookCard(book) {
    var store = global.BookLoopStore;
    var session = store && typeof store.getSession === 'function' ? store.getSession() : null;
    var isOwn = !!(session && store && typeof store.ownsBook === 'function' && store.ownsBook(book, session));
    var buyAction = isOwn
      ? '<span class="book-card__buy book-card__buy--own" title="这是你上架的教材，不能购买" aria-label="你上架的教材，不能购买">自己的</span>'
      : '<a class="book-card__buy" href="pay.html?book=' + encodeURIComponent(book.id) + '" aria-label="购买《' + escapeHTML(book.title) + '》">购买</a>';
    return (
      '<article class="book-card" data-book-id="' + escapeHTML(book.id) + '" data-category="' + escapeHTML(book.category) + '" data-condition="' + escapeHTML(book.condition) + '">' +
        renderBookCover(book) +
        '<div class="book-card__body">' +
          '<div class="book-card__top">' +
            '<span class="book-card__course">' + escapeHTML(book.courseName) + '</span>' +
            '<span class="condition-tag" data-condition="' + escapeHTML(book.condition) + '">' + escapeHTML(book.conditionLabel) + '</span>' +
          '</div>' +
          '<h3 class="book-card__title">' + escapeHTML(book.title) + '</h3>' +
          '<p class="book-card__meta">' + escapeHTML(book.collegeName + ' · ' + book.majorName + ' · ' + book.gradeName) + '</p>' +
          '<div class="book-card__bottom">' +
            '<div class="book-card__pricing">' +
              '<span class="book-card__price">' + formatMoney(book.price) + '</span>' +
              '<del class="book-card__old-price" aria-label="原价 ' + Number(book.originalPrice).toFixed(2) + ' 元">' + formatMoney(book.originalPrice) + '</del>' +
              '<span class="discount-chip" title="售价 ÷ 原价：' + book.discountPercent + '%">' + escapeHTML(book.discountText) + '</span>' +
            '</div>' +
            buyAction +
          '</div>' +
        '</div>' +
      '</article>'
    );
  }

  global.BookLoopCards = Object.freeze({
    escapeHTML: escapeHTML,
    formatMoney: formatMoney,
    renderBookCard: renderBookCard
  });
})(window);
