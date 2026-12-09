'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const appPath = path.join(__dirname, '..', 'app.py');
const source = fs.readFileSync(appPath, 'utf8');
const match = source.match(/<script>([\s\S]*?)<\/script>/);
if (!match) {
  throw new Error('app.py 中未找到内嵌 <script>');
}

const ctxStub = new Proxy({}, {
  get: function () { return function () {}; },
  set: function () { return true; }
});

const elements = {};
function fakeElement(id) {
  return {
    id: id,
    textContent: '',
    disabled: false,
    classList: { add: function () {}, remove: function () {}, toggle: function () {} },
    getAttribute: function () { return null; },
    getContext: function () { return ctxStub; }
  };
}

const documentStub = {
  getElementById: function (id) {
    if (!elements[id]) elements[id] = fakeElement(id);
    return elements[id];
  },
  querySelectorAll: function () { return []; },
  addEventListener: function () {}
};

const sandbox = {
  document: documentStub,
  Math: Math,
  setInterval: setInterval,
  clearInterval: clearInterval,
  console: console
};
vm.createContext(sandbox);
vm.runInContext(match[1], sandbox);

const START_CELLS = new Set(['10,10', '9,10', '8,10']);

function uniqueCells(list) {
  const seen = new Set();
  list.forEach(function (o) {
    const key = o.x + ',' + o.y;
    assert(!seen.has(key), '障碍物出现重复坐标 ' + key);
    seen.add(key);
  });
}

['easy', 'normal', 'hard'].forEach(function (diff) {
  sandbox.currentDifficulty = diff;
  sandbox.init();

  const spec = sandbox.DIFFICULTY[diff];
  assert.strictEqual(sandbox.obstacles.length, spec.obstacles, diff + ' 障碍物数量不符');
  assert.strictEqual(sandbox.baseInterval, spec.base, diff + ' 基础 tick 不符');
  uniqueCells(sandbox.obstacles);

  sandbox.obstacles.forEach(function (o) {
    assert(!START_CELLS.has(o.x + ',' + o.y), diff + ' 障碍物占用了蛇初始格 ' + o.x + ',' + o.y);
  });

  for (let i = 0; i < 25; i++) {
    sandbox.placeFood();
    const f = sandbox.food;
    assert(f, diff + ' 食物为空');
    assert(!sandbox.isObstacle(f.x, f.y), diff + ' 食物落在障碍物上');
    assert(!sandbox.snake.some(function (s) { return s.x === f.x && s.y === f.y; }),
      diff + ' 食物落在蛇身上');
  }
});

// 布局随机性：多次生成不应完全一致。
sandbox.currentDifficulty = 'normal';
sandbox.init();
const firstLayout = JSON.stringify(sandbox.obstacles.slice().sort(function (a, b) {
  return (a.x - b.x) || (a.y - b.y);
}));
let varied = false;
for (let i = 0; i < 5 && !varied; i++) {
  sandbox.init();
  const layout = JSON.stringify(sandbox.obstacles.slice().sort(function (a, b) {
    return (a.x - b.x) || (a.y - b.y);
  }));
  if (layout !== firstLayout) varied = true;
}
assert(varied, '多次开局障碍物布局完全一致，未体现随机性');

// 撞障碍物应触发 gameOver（running 置 false）。
sandbox.currentDifficulty = 'normal';
sandbox.init();
sandbox.running = true;
sandbox.paused = false;
const head = sandbox.snake[0];
sandbox.obstacles = [{ x: head.x + 1, y: head.y }];
sandbox.dir = { x: 1, y: 0 };
sandbox.nextDir = { x: 1, y: 0 };
sandbox.tick();
assert.strictEqual(sandbox.running, false, '撞障碍物后游戏应结束');

console.log('ALL GAME LOGIC TESTS PASSED');
