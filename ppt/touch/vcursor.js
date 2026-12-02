/* ============================================================
   虚拟鼠标跟随 + 摆动  ☝️🤓
   页面里需要有这段骨架（样式见 deck.css 末尾）：

     #vcursor  >  .vc-sway  >  .vc-tip  >  (.vc-face + .vc-hand)

   本文件只负责运动：
   - 只在有精确指针（鼠标/触控板）的设备启用
   - 位置：指数缓动，帧率无关；SMOOTH 越大越"黏"、越小越飘
   - 摆动：水平速度 → 目标角度 → 弹簧追赶（会过冲、回摆）
   ============================================================ */
(function () {
  var el = document.getElementById('vcursor');
  if (!el) return;
  // 触屏设备不接管
  if (!window.matchMedia || !window.matchMedia('(pointer: fine)').matches) return;

  var SMOOTH = 0.22;          // 每帧追上的比例（60fps 基准）

  var SWAY_GAIN = 0.55;       // 每 16.7ms 位移 1px → 目标角度（度）
  var SWAY_MAX  = 50;         // 目标角度上限（实际摆幅受刚度/阻尼影响）
  var SWAY_STIFF = 0.0060;    // 弹簧刚度：越大回得越快、越"紧"
  var SWAY_DAMP  = 0.90;      // 阻尼：越接近 1 晃得越久

  var sway = el.querySelector('.vc-sway');

  var tx = 0, ty = 0;         // 目标点
  var x = 0, y = 0;           // 当前点
  var prevX = 0;              // 上一帧的 x，用来算速度
  var angle = 0, angleV = 0;  // 摆动角度与角速度
  var started = false;        // 是否已收到第一次移动
  var visible = false;
  var lastT = 0;

  document.documentElement.classList.add('vcursor-on');

  function paint() {
    el.style.transform = 'translate3d(' + x + 'px, ' + y + 'px, 0)';
  }

  function tick(t) {
    var dt = lastT ? Math.min(t - lastT, 60) : 16.7;
    lastT = t;
    var frames = dt / 16.7;

    // 位置：指数缓动
    var k = 1 - Math.pow(1 - SMOOTH, frames);
    x += (tx - x) * k;
    y += (ty - y) * k;
    paint();

    // 速度：换算成「每 16.7ms 走了多少 px」，避免高刷屏角度偏小
    var vx = (x - prevX) / frames;
    prevX = x;

    // 摆动：目标角度跟着速度走，再用弹簧追，才会有过冲与回摆
    var target = Math.max(-SWAY_MAX, Math.min(SWAY_MAX, vx * SWAY_GAIN));
    angleV += (target - angle) * SWAY_STIFF;
    angleV *= SWAY_DAMP;
    angle += angleV;

    // 静止且晃完就别再写样式了
    if (Math.abs(angle) > 0.01 || Math.abs(angleV) > 0.01) {
      sway.style.transform = 'rotate(' + angle.toFixed(2) + 'deg)';
    } else if (angle !== 0) {
      angle = 0; angleV = 0;
      sway.style.transform = 'rotate(0deg)';
    }

    requestAnimationFrame(tick);
  }

  function show() {
    if (visible) return;
    visible = true;
    el.classList.add('on');
  }
  function hide() {
    if (!visible) return;
    visible = false;
    el.classList.remove('on');
  }

  // 用 pointermove 而不是 mousemove：
  // 頁面上只要有 pointerdown 呼叫 preventDefault()，瀏覽器就會抑制之後的相容
  // mouse 事件（mousemove 不再發），指標會在按住期間凍住。pointermove 不受影響。
  var hasPointer = !!window.PointerEvent;

  function onMove(e) {
    tx = e.clientX;
    ty = e.clientY;
    if (!started) {          // 第一次出现时直接落位，避免从 (0,0) 飞过来
      started = true;
      x = tx; y = ty; prevX = x;
      paint();
    }
    show();
  }

  document.addEventListener(hasPointer ? 'pointermove' : 'mousemove', onMove, { passive: true });

  document.addEventListener(hasPointer ? 'pointerdown' : 'mousedown',
    function () { el.classList.add('press'); });
  document.addEventListener(hasPointer ? 'pointerup' : 'mouseup',
    function () { el.classList.remove('press'); });

  // 指针离开窗口时淡出
  document.addEventListener('mouseout', function (e) {
    if (!e.relatedTarget && !e.toElement) hide();
  });
  window.addEventListener('blur', hide);
  document.addEventListener('mouseenter', show);

  requestAnimationFrame(tick);
})();
