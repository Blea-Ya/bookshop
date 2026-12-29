/**
 * 书循环 BookLoop · 微信支付风格演示收银台
 * ---------------------------------------------------------------------------
 * 重要：这是纯前端演示，不会真实扣款。
 * - 真实微信支付需要商户号、API 证书和后端签名 / 回调，前端无法单独完成。
 * - 本页用 qrcode-generator 生成一个演示订单二维码（内容只是演示文本）；
 *   点击「模拟扫码并完成支付」模拟支付成功，然后弹出卖家联系方式：
 *   种子教材卖家固定为 Blea，展示其微信二维码；注册用户上架的教材展示上架时留下的联系方式。
 * - 演示订单写入 localStorage 的 bookloop:v1:orders，供后续个人中心 / 成交记录使用。
 * - 卖家不能购买自己上架的教材：详情页会禁用购买按钮，直接访问收银台也会被拦截。
 */
(function () {
  'use strict';

  var data = window.BookLoopData;
  var store = window.BookLoopStore;
  var qrCodeGenerator = window.qrcode;

  function $(selector, root) {
    return (root || document).querySelector(selector);
  }

  function formatMoney(value) {
    return Number(value).toFixed(2);
  }

  var elements = {
    content: $('#pay-content'),
    error: $('#pay-error'),
    errorTitle: $('#pay-error .pay-error__title'),
    errorText: $('#pay-error .pay-error__text'),
    amount: $('#pay-amount'),
    status: $('#pay-status'),
    statusText: $('#pay-status-text'),
    cover: $('#pay-cover'),
    title: $('#pay-title'),
    meta: $('#pay-meta'),
    qr: $('#pay-qr'),
    orderId: $('#pay-order-id'),
    simulate: $('#pay-simulate'),
    simulateLabel: $('#pay-simulate-label'),
    modal: $('#contact-modal'),
    dialog: $('#contact-modal .contact-modal__dialog'),
    closeContact: $('#contact-close'),
    contactOrder: $('#contact-order'),
    contactTitle: $('#contact-title'),
    contactDesc: $('#contact-desc'),
    contactActions: $('.contact-actions'),
    qrCard: $('#contact-qr-card'),
    textCard: $('#contact-text-card'),
    contactTextValue: $('#contact-text-value'),
    saveQr: $('#contact-save-qr')
  };

  function showError(title, message) {
    if (elements.content) {
      elements.content.hidden = true;
    }
    if (elements.errorTitle && title) {
      elements.errorTitle.textContent = title;
    }
    if (elements.errorText && message) {
      elements.errorText.textContent = message;
    }
    if (elements.error) {
      elements.error.hidden = false;
    }
    document.title = '订单不存在 · 书循环 BookLoop';
  }

  if (!data || !qrCodeGenerator || typeof qrCodeGenerator !== 'function') {
    showError('收银台暂时无法使用', '演示数据或二维码组件没有加载成功，请返回首页重试。');
    return;
  }

  /* ------------------------------------------------------------------------
     解析 ?book=ID，校验教材是否在售
     ------------------------------------------------------------------------ */
  var params = new URLSearchParams(window.location.search);
  var bookId = String(params.get('book') || '').trim().toLowerCase();
  var book = null;
  for (var i = 0; i < data.books.length; i += 1) {
    if (data.books[i].id === bookId) {
      book = data.books[i];
      break;
    }
  }

  if (!book || book.status !== 'on-sale') {
    showError('没有找到这笔教材订单', '链接里的教材编号无效或已经下架，回到首页看看其他在售教材吧。');
    return;
  }

  var session = store && typeof store.getSession === 'function' ? store.getSession() : null;
  if (session && store && typeof store.ownsBook === 'function' && store.ownsBook(book, session)) {
    showError(
      '不能购买自己上架的教材',
      '这本教材的卖家就是你当前登录的账号，不能向自己购买。请看看其他同学的在售教材，或到个人中心管理自己的在售教材。'
    );
    return;
  }
  var existingOrders = store && typeof store.getOrders === 'function' ? store.getOrders() : [];
  var existingOrder = null;
  for (var j = 0; j < existingOrders.length; j += 1) {
    var candidateOrder = existingOrders[j];
    if (candidateOrder.bookId !== book.id || candidateOrder.status !== 'paid' || candidateOrder.demo !== true) {
      continue;
    }
    // 之前其他人买过这本书，不代表当前用户已经支付；只恢复当前买家自己的订单。
    var currentBuyerKey = session && store && typeof store.getAccountSellerKey === 'function'
      ? store.getAccountSellerKey(session)
      : '';
    var candidateBuyerKey = store && typeof store.getOrderBuyerKey === 'function'
      ? store.getOrderBuyerKey(candidateOrder)
      : '';
    var sameBuyer;
    if (candidateBuyerKey) {
      sameBuyer = !!currentBuyerKey && candidateBuyerKey === currentBuyerKey;
    } else if (session) {
      sameBuyer = candidateOrder.buyer === session.nickname || candidateOrder.buyer === session.username;
    } else {
      sameBuyer = !candidateOrder.buyerId && candidateOrder.buyer === '访客';
    }
    if (sameBuyer) {
      existingOrder = existingOrders[j];
      break;
    }
  }

  /* ------------------------------------------------------------------------
     订单信息 & 页面文案
     ------------------------------------------------------------------------ */
  function createOrderId() {
    var now = new Date();
    var y = now.getFullYear();
    var m = String(now.getMonth() + 1).padStart(2, '0');
    var d = String(now.getDate()).padStart(2, '0');
    var random = Math.random().toString(36).slice(2, 6).toUpperCase();
    return 'BL' + y + m + d + '-' + book.id.toUpperCase() + '-' + random;
  }

  var currentOrder = existingOrder || {
    id: createOrderId(),
    bookId: book.id,
    title: book.title,
    amount: Number(book.price.toFixed(2)),
    status: 'pending',
    demo: true
  };
  var paying = false;
  var lastFocusedBeforeModal = null;

  document.title = '微信支付 · 演示收银台 · ' + book.title;
  var sellerId = book.sellerId || 'blea';
  var sellerName = book.sellerName || 'Blea';
  var usesSellerQr = sellerId === 'blea' && !book.contact;
  elements.amount.textContent = formatMoney(book.price);
  elements.cover.src = book.coverImage;
  elements.cover.alt = '《' + book.title + '》封面';
  elements.title.textContent = book.title;
  elements.meta.textContent = book.conditionLabel + ' · 原价 ¥' + formatMoney(book.originalPrice) + ' · 卖家 ' + sellerName;
  elements.orderId.textContent = currentOrder.id;
  elements.contactTitle.textContent = '联系卖家 ' + sellerName;
  if (usesSellerQr) {
    elements.qrCard.hidden = false;
    elements.textCard.hidden = true;
    elements.saveQr.hidden = false;
    elements.contactActions.classList.remove('contact-actions--single');
    elements.contactDesc.textContent = '使用微信扫一扫，添加 ' + sellerName + ' 为朋友。记得备注所购书名，方便卖家核对订单。';
  } else {
    elements.qrCard.hidden = true;
    elements.saveQr.hidden = true;
    elements.contactActions.classList.add('contact-actions--single');
    elements.textCard.hidden = false;
    elements.contactTextValue.textContent = book.contact || '卖家暂未留下联系方式，请先在留言区留言。';
    elements.contactDesc.textContent = '请通过下方联系方式与卖家 ' + sellerName + ' 确认交易时间与地点，记得备注所购书名。';
  }

  /* ------------------------------------------------------------------------
     生成演示订单二维码（真实可扫，但内容只是演示文字，不是付款链接）
     ------------------------------------------------------------------------ */
  function renderQr(order) {
    var payload = [
      'BOOKLOOP DEMO PAY',
      'ORDER=' + order.id,
      'BOOK=' + book.id,
      'AMOUNT=' + formatMoney(book.price) + ' CNY',
      'NOT A REAL PAYMENT'
    ].join('\n');
    var qr = qrCodeGenerator(0, 'M');
    qr.addData(payload);
    qr.make();
    elements.qr.innerHTML = qr.createSvgTag({
      cellSize: 4,
      margin: 3,
      scalable: true,
      alt: { text: '书循环演示订单二维码，仅展示演示订单信息，不会真实扣款' }
    });
  }

  renderQr(currentOrder);

  /* ------------------------------------------------------------------------
     联系方式弹窗
     ------------------------------------------------------------------------ */
  function getFocusable() {
    return Array.prototype.slice
      .call(elements.dialog.querySelectorAll('a[href], button:not([disabled])'))
      .filter(function (element) {
        return element.offsetParent !== null;
      });
  }

  function openContactModal() {
    if (!elements.modal) {
      return;
    }
    // 用程序模拟点击时 activeElement 可能仍是 body；此时把焦点还给支付按钮。
    lastFocusedBeforeModal =
      document.activeElement && document.activeElement !== document.body
        ? document.activeElement
        : elements.simulate;
    elements.contactOrder.textContent =
      '已支付：' + book.title + ' · ¥' + formatMoney(book.price);
    elements.modal.hidden = false;
    document.body.classList.add('has-contact-modal');
    elements.dialog.focus({ preventScroll: true });
  }

  function closeContactModal() {
    if (!elements.modal || elements.modal.hidden) {
      return;
    }
    elements.modal.hidden = true;
    document.body.classList.remove('has-contact-modal');
    if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === 'function') {
      lastFocusedBeforeModal.focus({ preventScroll: true });
    }
  }

  elements.closeContact.addEventListener('click', closeContactModal);
  Array.prototype.forEach.call(
    elements.modal.querySelectorAll('[data-contact-close]'),
    function (element) {
      element.addEventListener('click', closeContactModal);
    }
  );
  document.addEventListener('keydown', function (event) {
    if (!elements.modal || elements.modal.hidden) {
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      closeContactModal();
      return;
    }
    if (event.key === 'Tab') {
      var focusable = getFocusable();
      if (!focusable.length) {
        return;
      }
      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === elements.dialog)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  /* ------------------------------------------------------------------------
     支付状态切换
     ------------------------------------------------------------------------ */
  function markPaid(order) {
    currentOrder = order;
    elements.content.classList.add('is-paid');
    elements.statusText.textContent = '支付成功 · 订单已完成';
    elements.orderId.textContent = order.id;
    elements.simulate.classList.remove('is-loading');
    elements.simulate.classList.add('is-paid');
    elements.simulate.disabled = false;
    elements.simulateLabel.textContent = '查看卖家联系方式';
  }

  if (existingOrder) {
    markPaid(existingOrder);
  }

  elements.simulate.addEventListener('click', function () {
    if (paying) {
      return;
    }
    if (currentOrder.status === 'paid') {
      openContactModal();
      return;
    }

    paying = true;
    elements.simulate.disabled = true;
    elements.simulate.classList.add('is-loading');
    elements.simulateLabel.textContent = '正在确认支付结果…';
    elements.statusText.textContent = '已扫码，正在确认支付结果…';

    // 纯前端演示：用短暂延时模拟“扫码后微信支付回调确认成功”。
    window.setTimeout(function () {
      paying = false;
      if (store && typeof store.getSession === 'function') {
        session = store.getSession();
      }
      if (session && store && typeof store.ownsBook === 'function' && store.ownsBook(book, session)) {
        showError('不能购买自己上架的教材', '这本教材的卖家就是你当前登录的账号，不能向自己购买。');
        return;
      }
      var paidOrder = {
        id: currentOrder.id,
        bookId: book.id,
        title: book.title,
        amount: Number(book.price.toFixed(2)),
        originalPrice: Number(book.originalPrice.toFixed(2)),
        conditionLabel: book.conditionLabel,
        coverImage: book.coverImage,
        buyer: session ? session.nickname || session.username : '访客',
        buyerId: session ? String(session.username || '').toLowerCase() : '',
        seller: sellerName,
        sellerId: sellerId,
        contact: usesSellerQr ? '' : book.contact || '',
        contactQr: usesSellerQr ? 'assets/contact/blea-wechat-qr.png' : '',
        status: 'paid',
        channel: 'wechat-pay-demo',
        demo: true,
        paidAt: new Date().toISOString()
      };
      var saved = store && typeof store.addOrder === 'function' ? store.addOrder(paidOrder) : null;
      if (!saved) {
        elements.simulate.disabled = false;
        elements.simulate.classList.remove('is-loading');
        elements.simulateLabel.textContent = '模拟扫码并完成支付';
        elements.statusText.textContent = '订单未提交';
        showError('订单提交失败', '这笔订单未能保存，请确认不是购买自己的教材，或浏览器本地存储可用后再试。');
        return;
      }
      markPaid(saved);
      openContactModal();
    }, 900);
  });
})();
