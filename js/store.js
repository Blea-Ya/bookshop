/**
 * 书循环 BookLoop · 本地数据层（store）
 * ---------------------------------------------------------------------------
 * 这是纯前端课程演示，没有后端：账号、登录状态都保存在浏览器 localStorage。
 * 真实上线时密码必须由后端加盐哈希后存储，绝不能像这里一样明文保存。
 *
 * 存储键统一带命名空间和版本号，后续页面可以继续复用：
 *   bookloop:v1:users    -> 已注册用户数组
 *   bookloop:v1:session  -> 当前登录会话（未登录时不存入或已移除）
 *   bookloop:v1:orders   -> 演示支付产生的订单记录（不会真实扣款）
 *   bookloop:v1:messages -> 书籍详情页的留言记录（本机保存）
 *   bookloop:v1:listings -> 注册用户发布的在售教材（sellerId / sellerName 绑定上架时的登录账号）
 *   bookloop:v1:favorites -> 登录用户收藏的教材（按用户名归属）
 *   bookloop:v1:profiles  -> 个人中心资料（姓名 / 性别 / 头像 / 联系方式 / 邮箱 / 手机号）
 *   bookloop:v1:blea-owner -> 已识别为 Blea 的登录账号（该账号拥有种子教材，不能再向自己购买）
 */
(function (global) {
  'use strict';

  var STORAGE_PREFIX = 'bookloop:v1:';

  var KEYS = Object.freeze({
    users: STORAGE_PREFIX + 'users',
    session: STORAGE_PREFIX + 'session',
    orders: STORAGE_PREFIX + 'orders',
    messages: STORAGE_PREFIX + 'messages',
    listings: STORAGE_PREFIX + 'listings',
    favorites: STORAGE_PREFIX + 'favorites',
    profiles: STORAGE_PREFIX + 'profiles',
    bleaOwner: STORAGE_PREFIX + 'blea-owner'
  });

  // 默认演示账号：由用户指定 admin / 123456。
  var DEFAULT_ADMIN = Object.freeze({
    username: 'admin',
    nickname: '管理员',
    password: '123456',
    role: 'admin',
    createdAt: '2026-09-01T00:00:00.000Z'
  });

  /**
   * 读取并解析 JSON；localStorage 被禁用或内容损坏时回退到 fallback。
   */
  function readJSON(key, fallback) {
    try {
      var raw = global.localStorage.getItem(key);
      if (raw === null) {
        return fallback;
      }
      return JSON.parse(raw);
    } catch (error) {
      return fallback;
    }
  }

  /**
   * 写入 JSON，返回是否成功（浏览器禁用本地存储时会失败）。
   */
  function writeJSON(key, value) {
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      return false;
    }
  }

  function normalizeUsername(value) {
    return String(value === undefined || value === null ? '' : value)
      .trim()
      .toLowerCase();
  }

  function getUsers() {
    var list = readJSON(KEYS.users, []);
    if (!Array.isArray(list)) {
      return [];
    }
    // 过滤掉结构不完整的脏数据，避免后续 find 时出错。
    return list.filter(function (item) {
      return item && typeof item.username === 'string';
    });
  }

  /**
   * 每次进入认证页时确认默认账号存在；已存在则绝不覆盖。
   * 即使本地数据被清空，admin / 123456 也能继续登录。
   */
  function ensureDefaultAdmin() {
    var users = getUsers();
    var exists = users.some(function (item) {
      return normalizeUsername(item.username) === DEFAULT_ADMIN.username;
    });
    if (exists) {
      return true;
    }
    users.push({
      username: DEFAULT_ADMIN.username,
      nickname: DEFAULT_ADMIN.nickname,
      password: DEFAULT_ADMIN.password,
      role: DEFAULT_ADMIN.role,
      createdAt: DEFAULT_ADMIN.createdAt
    });
    return writeJSON(KEYS.users, users);
  }

  /**
   * 按用户名查找（不区分大小写）。返回值是用户对象或 null。
   */
  function findUserByUsername(username) {
    var target = normalizeUsername(username);
    if (!target) {
      return null;
    }
    var users = getUsers();
    for (var i = 0; i < users.length; i += 1) {
      if (normalizeUsername(users[i].username) === target) {
        return users[i];
      }
    }
    return null;
  }

  /**
   * 注册新用户：用户名唯一（不区分大小写），成功返回 { ok: true, user }。
   * 失败原因：'duplicate'（已存在）或 'storage'（本地存储写入失败）。
   */
  function createUser(payload) {
    var username = normalizeUsername(payload && payload.username);
    var nickname = String((payload && payload.nickname) || '').trim();
    var password = String((payload && payload.password) || '');
    var users = getUsers();

    var duplicated = users.some(function (item) {
      return normalizeUsername(item.username) === username;
    });
    if (duplicated) {
      return { ok: false, reason: 'duplicate' };
    }

    var newUser = {
      username: username,
      nickname: nickname,
      password: password,
      role: 'student',
      createdAt: new Date().toISOString()
    };

    users.push(newUser);
    if (!writeJSON(KEYS.users, users)) {
      return { ok: false, reason: 'storage' };
    }

    // 返回给页面时去掉密码字段，页面只需要 id 信息。
    return {
      ok: true,
      user: {
        username: newUser.username,
        nickname: newUser.nickname,
        role: newUser.role,
        createdAt: newUser.createdAt
      }
    };
  }

  /**
   * 校验账号密码。成功返回“去掉 password 的安全用户对象”，失败返回 null。
   * 登录失败时页面只提示“账号或密码不正确”，不暴露具体是哪一项错了。
   */
  function verifyCredentials(username, password) {
    var user = findUserByUsername(username);
    if (!user && normalizeUsername(username) === DEFAULT_ADMIN.username) {
      // 本地存储不可写时也能验证内置管理员，写入会话失败会由页面给出提示。
      user = DEFAULT_ADMIN;
    }
    if (!user || typeof user.password !== 'string' || user.password !== password) {
      return null;
    }
    return {
      username: user.username,
      nickname: user.nickname || user.username,
      role: user.role || 'student',
      createdAt: user.createdAt || ''
    };
  }

  /**
   * 当前登录会话：{ username, nickname, role, loginAt }；未登录返回 null。
   */
  function getSession() {
    var session = readJSON(KEYS.session, null);
    if (!session || typeof session !== 'object' || typeof session.username !== 'string') {
      return null;
    }
    return session;
  }

  /**
   * 写入登录状态到 localStorage（刷新页面、重新打开浏览器后仍在）。
   * 成功返回写入的 session，失败返回 null。
   */
  function setSession(user) {
    var session = {
      username: user.username,
      nickname: user.nickname || user.username,
      role: user.role || 'student',
      loginAt: new Date().toISOString()
    };
    return writeJSON(KEYS.session, session) ? session : null;
  }

  function clearSession() {
    try {
      global.localStorage.removeItem(KEYS.session);
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * 演示支付订单（后续「个人中心 / 成交记录」可以复用）。
   * 仅记录在本机 localStorage，不代表真实资金交易。
   */
  function getOrders() {
    var list = readJSON(KEYS.orders, []);
    if (!Array.isArray(list)) {
      return [];
    }
    var valid = list.filter(function (item) {
      return item && typeof item.bookId === 'string' && typeof item.status === 'string';
    });
    // 修复历史自购订单：旧版本允许卖家购买自己的教材，这些不是有效成交。
    // 读取时直接清理并回写，个人中心的成交记录与数量也不会再统计它们。
    var cleaned = valid.filter(function (item) {
      return !isSelfPurchaseOrder(item);
    });
    if (cleaned.length !== list.length) {
      writeJSON(KEYS.orders, cleaned);
    }
    return cleaned;
  }

  function addOrder(order) {
    // 数据层兜底：即使绕过按钮直接调用，也不能写入自己购买自己教材的订单。
    if (!order || typeof order !== 'object' || isSelfPurchaseOrder(order)) {
      return null;
    }
    var orders = getOrders();
    var record = Object.assign({}, order);
    orders.unshift(record);
    return writeJSON(KEYS.orders, orders) ? record : null;
  }

  /**
   * 书籍详情页留言：按写入顺序保存，刷新后仍可读取。
   * 这是纯前端演示数据，只保存在当前浏览器，不会发送给真实卖家。
   */
  function getMessages() {
    var list = readJSON(KEYS.messages, []);
    if (!Array.isArray(list)) {
      return [];
    }
    return list.filter(function (item) {
      return item && typeof item.bookId === 'string' && typeof item.text === 'string';
    });
  }

  function addMessage(message) {
    var messages = getMessages();
    var record = Object.assign({}, message);
    messages.push(record);
    return writeJSON(KEYS.messages, messages) ? record : null;
  }

  /**
   * 用户上架的教材。
   * 卖家不从前端表单接收，而是强制取当前登录会话：
   *   - 种子数据 44 本在 js/data.js 里统一归属 Blea
   *   - 注册用户上架的新教材 sellerId = 'user:' + username，sellerName = 登录昵称
   * 这样其他用户登录 / 切换账号不会改变已有教材的卖家归属。
   */
  function getListings() {
    var list = readJSON(KEYS.listings, []);
    if (!Array.isArray(list)) {
      return [];
    }
    return list.filter(function (item) {
      return (
        item &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        typeof item.sellerId === 'string' &&
        typeof item.sellerName === 'string' &&
        typeof item.status === 'string'
      );
    });
  }

  function createListing(payload) {
    var session = getSession();
    if (!session) {
      return { ok: false, reason: 'auth' };
    }
    payload = payload || {};
    var title = String(payload.title || '').trim();
    var author = String(payload.author || '').trim() || '佚名';
    var contact = String(payload.contact || '').trim().slice(0, 40);
    var originalPrice = Number(payload.originalPrice);
    var price = Number(payload.price);
    var fields = ['collegeId', 'majorId', 'gradeId', 'courseId', 'category', 'condition'];
    if (!title || title.length > 40) {
      return { ok: false, reason: 'title' };
    }
    for (var i = 0; i < fields.length; i += 1) {
      if (!payload[fields[i]]) {
        return { ok: false, reason: fields[i] };
      }
    }
    if (!isFinite(originalPrice) || originalPrice <= 0) {
      return { ok: false, reason: 'originalPrice' };
    }
    if (!isFinite(price) || price <= 0) {
      return { ok: false, reason: 'price' };
    }
    if (price > originalPrice) {
      return { ok: false, reason: 'price-range' };
    }
    if (contact.length < 2) {
      return { ok: false, reason: 'contact' };
    }

    var listings = getListings();
    var id = '';
    do {
      id = 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    } while (listings.some(function (item) { return item.id === id; }));

    var listing = {
      id: id,
      title: title,
      author: author,
      collegeId: String(payload.collegeId),
      majorId: String(payload.majorId),
      gradeId: String(payload.gradeId),
      courseId: String(payload.courseId),
      category: String(payload.category),
      condition: String(payload.condition),
      originalPrice: Number(originalPrice.toFixed(2)),
      price: Number(price.toFixed(2)),
      status: 'on-sale',
      listedAt: new Date().toISOString(),
      sellerId: 'user:' + normalizeUsername(session.username),
      sellerName: String(session.nickname || session.username).trim() || normalizeUsername(session.username),
      contact: contact,
      coverImage: 'assets/covers/user-placeholder.svg'
    };
    listings.push(listing);
    if (!writeJSON(KEYS.listings, listings)) {
      return { ok: false, reason: 'storage' };
    }
    return { ok: true, listing: listing };
  }

  /* ------------------------------------------------------------------------
     收藏（按登录用户名保存，不同账号互不影响）
     ------------------------------------------------------------------------ */
  function getFavorites(username) {
    var list = readJSON(KEYS.favorites, []);
    if (!Array.isArray(list)) {
      return [];
    }
    var target = normalizeUsername(username);
    return list.filter(function (item) {
      return item && normalizeUsername(item.username) === target && typeof item.bookId === 'string';
    }).sort(function (a, b) {
      return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    });
  }

  function isFavorite(username, bookId) {
    return getFavorites(username).some(function (item) {
      return item.bookId === bookId;
    });
  }

  function toggleFavorite(username, bookId) {
    var target = normalizeUsername(username);
    if (!target || !bookId) {
      return { ok: false, reason: 'invalid' };
    }
    var all = readJSON(KEYS.favorites, []);
    if (!Array.isArray(all)) {
      all = [];
    }
    all = all.filter(function (item) {
      return item && typeof item === 'object' && typeof item.bookId === 'string' && typeof item.username === 'string';
    });
    var index = -1;
    for (var i = 0; i < all.length; i += 1) {
      if (normalizeUsername(all[i].username) === target && all[i].bookId === bookId) {
        index = i;
        break;
      }
    }
    var favorited;
    if (index !== -1) {
      all.splice(index, 1);
      favorited = false;
    } else {
      all.unshift({
        username: target,
        bookId: bookId,
        createdAt: new Date().toISOString()
      });
      favorited = true;
    }
    return writeJSON(KEYS.favorites, all) ? { ok: true, favorited: favorited } : { ok: false, reason: 'storage' };
  }

  /* ------------------------------------------------------------------------
     个人资料
     ------------------------------------------------------------------------ */
  function getProfile(username) {
    var target = normalizeUsername(username);
    var profiles = readJSON(KEYS.profiles, {});
    if (!profiles || typeof profiles !== 'object' || Array.isArray(profiles)) {
      return null;
    }
    var profile = profiles[target];
    if (!profile || typeof profile !== 'object') {
      return null;
    }
    return {
      username: target,
      name: String(profile.name || ''),
      gender: String(profile.gender || ''),
      avatar: String(profile.avatar || ''),
      contact: String(profile.contact || ''),
      email: String(profile.email || ''),
      phone: String(profile.phone || ''),
      updatedAt: String(profile.updatedAt || '')
    };
  }

  function saveProfile(username, payload) {
    var session = getSession();
    var target = normalizeUsername(username);
    if (!session || normalizeUsername(session.username) !== target) {
      return { ok: false, reason: 'auth' };
    }
    payload = payload || {};
    var name = String(payload.name || '').trim();
    if (name.length < 2 || name.length > 20) {
      return { ok: false, reason: 'name' };
    }
    var profile = {
      username: target,
      name: name,
      gender: String(payload.gender || ''),
      avatar: String(payload.avatar || ''),
      contact: String(payload.contact || '').trim().slice(0, 40),
      email: String(payload.email || '').trim().slice(0, 60),
      phone: String(payload.phone || '').trim().slice(0, 11),
      updatedAt: new Date().toISOString()
    };
    var profiles = readJSON(KEYS.profiles, {});
    if (!profiles || typeof profiles !== 'object' || Array.isArray(profiles)) {
      profiles = {};
    }
    profiles[target] = profile;
    if (!writeJSON(KEYS.profiles, profiles)) {
      return { ok: false, reason: 'storage' };
    }
    // 姓名同时更新到用户资料与当前会话昵称，页面顶部账户区保持一致。
    var users = getUsers();
    var changed = false;
    users.forEach(function (user) {
      if (normalizeUsername(user.username) === target && user.nickname !== name) {
        user.nickname = name;
        changed = true;
      }
    });
    if (changed) {
      writeJSON(KEYS.users, users);
    }
    setSession({ username: session.username, nickname: name, role: session.role });
    return { ok: true, profile: profile };
  }

  /* ------------------------------------------------------------------------
     卖家身份 & 自购保护
     ------------------------------------------------------------------------
     - 种子 44 本教材的 sellerId 是 'blea'。注册账号中，用户名或资料姓名为
       Blea 的账号被视为 Blea 本人，第一次识别后会把绑定写入 blea-owner，
       即使之后修改资料姓名也仍然是 Blea。
     - 普通注册用户仍然是 sellerId = 'user:' + username。
     - 统一身份键后，Blea 的种子教材和自己的用户上架教材都属于同一个卖家。
     ------------------------------------------------------------------------ */
  function getBleaOwnerUsername() {
    var bound = normalizeUsername(readJSON(KEYS.bleaOwner, ''));
    if (bound && (bound === 'blea' || findUserByUsername(bound))) {
      return bound;
    }
    var users = getUsers();
    var candidate = null;
    for (var i = 0; i < users.length; i += 1) {
      if (normalizeUsername(users[i].username) === 'blea') {
        candidate = users[i];
        break;
      }
    }
    if (!candidate) {
      for (var j = 0; j < users.length; j += 1) {
        var profile = getProfile(users[j].username);
        if (normalizeUsername(users[j].nickname) === 'blea' || (profile && normalizeUsername(profile.name) === 'blea')) {
          candidate = users[j];
          break;
        }
      }
    }
    if (!candidate) {
      return '';
    }
    bound = normalizeUsername(candidate.username);
    writeJSON(KEYS.bleaOwner, bound);
    return bound;
  }

  function isBleaAccount(user) {
    if (!user || typeof user !== 'object') {
      return false;
    }
    var username = normalizeUsername(user.username);
    var names = [user.nickname, user.name];
    if (username) {
      var account = findUserByUsername(username);
      if (account && account.nickname) {
        names.push(account.nickname);
      }
      var profile = getProfile(username);
      if (profile && profile.name) {
        names.push(profile.name);
      }
    }
    var namedBlea = names.some(function (name) {
      return normalizeUsername(name) === 'blea';
    });
    var owner = getBleaOwnerUsername();
    if (owner) {
      return !!username && owner === username;
    }
    if (username === 'blea') {
      writeJSON(KEYS.bleaOwner, username);
      return true;
    }
    if (namedBlea && username) {
      writeJSON(KEYS.bleaOwner, username);
      return true;
    }
    // 没有 buyerId 的旧订单只能根据留言昵称判断。
    return !username && namedBlea;
  }

  function getAccountSellerKey(user) {
    if (!user || typeof user !== 'object') {
      return '';
    }
    if (isBleaAccount(user)) {
      return 'blea';
    }
    var username = normalizeUsername(user.username);
    return username ? 'user:' + username : '';
  }

  function getBookSellerKey(book) {
    if (!book) {
      return '';
    }
    var sellerId = normalizeUsername(book.sellerId || 'blea');
    if (sellerId === 'blea') {
      return 'blea';
    }
    if (sellerId.indexOf('user:') === 0) {
      var username = sellerId.slice(5);
      if (isBleaAccount({ username: username, nickname: book.sellerName || '' })) {
        return 'blea';
      }
    }
    return sellerId;
  }

  function ownsBook(book, user) {
    var accountKey = getAccountSellerKey(user);
    return !!accountKey && accountKey === getBookSellerKey(book);
  }

  function getOrderBuyerKey(order) {
    if (!order || typeof order !== 'object') {
      return '';
    }
    var buyerId = normalizeUsername(order.buyerId);
    if (buyerId) {
      if (isBleaAccount({ username: buyerId, nickname: order.buyer || '' })) {
        return 'blea';
      }
      return 'user:' + buyerId;
    }
    // 旧版本订单可能没有 buyerId，只能识别 Blea 的旧自购订单。
    return normalizeUsername(order.buyer) === 'blea' ? 'blea' : '';
  }

  function getOrderSellerKey(order) {
    if (!order || typeof order !== 'object') {
      return '';
    }
    var sellerId = normalizeUsername(order.sellerId || 'blea');
    if (sellerId.indexOf('user:') === 0) {
      if (isBleaAccount({ username: sellerId.slice(5), nickname: order.seller || '' })) {
        return 'blea';
      }
    }
    return sellerId;
  }

  function isSelfPurchaseOrder(order) {
    var buyerKey = getOrderBuyerKey(order);
    return !!buyerKey && buyerKey === getOrderSellerKey(order);
  }

  function isSellerOfOrder(order, user) {
    var accountKey = getAccountSellerKey(user);
    return !!accountKey && accountKey === getOrderSellerKey(order);
  }

  global.BookLoopStore = Object.freeze({
    KEYS: KEYS,
    DEFAULT_ADMIN: DEFAULT_ADMIN,
    normalizeUsername: normalizeUsername,
    getUsers: getUsers,
    ensureDefaultAdmin: ensureDefaultAdmin,
    findUserByUsername: findUserByUsername,
    createUser: createUser,
    verifyCredentials: verifyCredentials,
    getSession: getSession,
    setSession: setSession,
    clearSession: clearSession,
    getOrders: getOrders,
    addOrder: addOrder,
    getMessages: getMessages,
    addMessage: addMessage,
    getListings: getListings,
    createListing: createListing,
    getFavorites: getFavorites,
    isFavorite: isFavorite,
    toggleFavorite: toggleFavorite,
    getProfile: getProfile,
    saveProfile: saveProfile,
    isBleaAccount: isBleaAccount,
    getAccountSellerKey: getAccountSellerKey,
    getBookSellerKey: getBookSellerKey,
    ownsBook: ownsBook,
    getOrderBuyerKey: getOrderBuyerKey,
    getOrderSellerKey: getOrderSellerKey,
    isSelfPurchaseOrder: isSelfPurchaseOrder,
    isSellerOfOrder: isSellerOfOrder
  });
})(window);
