(function (global) {
	"use strict";
	function Size(iWidth, iHeight) {
		var _width = 0;
		var _height = 0;
		if (iWidth instanceof Object && typeof iHeight === "undefined") {
			_width = parseFloat(iWidth.width);
			_height = parseFloat(iWidth.height);
		} else {
			_width = parseFloat(iWidth);
			_height = parseFloat(iHeight);
		}
		var _handlers = [];
		var _onchange = null;
		function raiseChange() {
			var eventData = {
				width: _width,
				height: _height
			};
			for (var i = 0; i < _handlers.length; i++) {
				_handlers[i].call(this, eventData);
			}
			if (typeof _onchange === "function") {
				_onchange.call(this, eventData);
			}
		}
		Object.defineProperty(this, "width", {
			get: function () { return _width; },
			set: function (value) {
				if (_width !== value) {
					_width = value;
					raiseChange.call(this);
				}
			},
			enumerable: true
		});
		Object.defineProperty(this, "height", {
			get: function () { return _height; },
			set: function (value) {
				if (_height !== value) {
					_height = value;
					raiseChange.call(this);
				}
			},
			enumerable: true
		});
		this.addEventListener = function (handler) {
			_handlers.push(handler);
		};
		this.removeEventListener = function (handler) {
			var index = _handlers.indexOf(handler);
			if (index > -1) {
				_handlers.splice(index, 1);
			}
		};
		Object.defineProperty(this, "onchange", {
			get: function () { return _onchange; },
			set: function (handler) {
				_onchange = handler;
			}
		});
		this.dispose = function () {
			_handlers = [];
			_onchange = void 0;
		};
		this.valueOf = function () {
			return "(" + this.width + ", " + this.height + ")";
		}
		this.toString = function () {
			return "(" + this.width + ", " + this.height + ")";
		}
		this.equals = function (b) {
			return this.width === b.width && this.height === b.height;
		}
		this.toJSON = function () {
			return {
				width: this.width,
				height: this.height
			};
		};
		Size.fromJSON = function (obj) {
			return new Size(obj.width, obj.height);
		};
	}
	global.Size = Size;
	function Position(iX, iY) {
		var _x = 0;
		var _y = 0;
		if (iX instanceof Object && typeof iY === "undefined") {
			_x = parseFloat(iX.x || 0);
			_y = parseFloat(iX.y || 0);
		} else {
			_x = parseFloat(iX || 0);
			_y = parseFloat(iY || 0);
		}
		var _handlers = [];
		var _onchange = null;
		function raiseChange(propertyName) {
			var eventData = {
				x: _x,
				y: _y,
				propertyName: propertyName
			};
			for (var i = 0; i < _handlers.length; i++) {
				_handlers[i].call(this, eventData);
			}
			if (typeof _onchange === "function") {
				_onchange.call(this, eventData);
			}
		}
		Object.defineProperty(this, "x", {
			get: function () { return _x; },
			set: function (value) {
				if (_x !== value) {
					_x = value;
					raiseChange.call(this, "x");
				}
			},
			enumerable: true
		});
		Object.defineProperty(this, "y", {
			get: function () { return _y; },
			set: function (value) {
				if (_y !== value) {
					_y = value;
					raiseChange.call(this, "y");
				}
			},
			enumerable: true
		});
		this.addEventListener = function (handler) {
			_handlers.push(handler);
		};
		this.removeEventListener = function (handler) {
			var index = _handlers.indexOf(handler);
			if (index > -1) {
				_handlers.splice(index, 1);
			}
		};
		Object.defineProperty(this, "onchange", {
			get: function () { return _onchange; },
			set: function (handler) {
				_onchange = handler;
			}
		});
		this.dispose = function () {
			_handlers.length = 0;
			_onchange = void 0;
		};
		this.valueOf = function () {
			return "(" + this.x + ", " + this.y + ")";
		}
		this.toString = function () {
			return "(" + this.x + ", " + this.y + ")";
		}
		this.equals = function (b) {
			return this.x === b.x && this.y === b.y;
		}
		this.toJSON = function () {
			return {
				x: this.x,
				y: this.y
			};
		};
		Size.fromJSON = function (obj) {
			return new Size(obj.x, obj.y);
		};
	}
	global.Position = Position;
	/**
	 * 在数组中查找第一个与指定键匹配的元素，返回其下标。
	 * 支持自定义相等比较函数，并可选择是否启用二分查找（要求数组已排序）。
	 *
	 * @param {Array} array - 待搜索的数组。
	 * @param {*} key - 要查找的键。
	 * @param {Function} [compare] - 相等比较函数，默认使用严格相等 (a, b) => a === b。
	 *       该函数接收两个参数（数组元素和 key），若相等应返回 true，否则 false。
	 * @param {Object} [options] - 可选配置项。
	 * @param {boolean} [options.sorted=false] - 指示数组是否已按比较键排序。若为 true 且能获得有效的排序比较函数，
	 *       则使用二分查找，否则降级为线性查找。
	 * @param {Function} [options.orderCompare] - 排序比较函数，用于二分查找时判断元素与 key 的大小关系。
	 *       该函数接收两个参数（数组元素和 key），应返回：
	 *       - 负数 表示 元素 < key
	 *       - 0    表示 元素 == key
	 *       - 正数 表示 元素 > key
	 *       若不提供，则当相等比较函数为默认的严格相等时，会自动推导一个适用于数字/字符串的排序比较函数。
	 *
	 * @returns {number} 第一个匹配元素的下标（从 0 开始），若未找到则返回 -1。
	 *
	 * @example
	 * // 基本用法（线性查找）
	 * var arr = [5, 2, 8, 1, 9];
	 * find(arr, 8); // 返回 2
	 *
	 * @example
	 * // 有序数组二分查找
	 * var sortedArr = [1, 2, 5, 8, 9];
	 * find(sortedArr, 5, { sorted: true }); // 返回 2
	 *
	 * @example
	 * // 对象数组自定义比较
	 * var users = [{ id: 3 }, { id: 1 }, { id: 2 }];
	 * find(users, 2, function(u, id) { return u.id === id; }); // 返回 2
	 *
	 * @example
	 * // 对象数组排序后二分查找
	 * var usersSorted = [{ id: 1 }, { id: 2 }, { id: 3 }];
	 * find(usersSorted, 2, null, {
	 *     sorted: true,
	 *     orderCompare: function(item, key) { return item.id - key; }
	 * }); // 返回 1
	 */
	function find(array, key, compare, options) {
		if (typeof compare === 'object' && options === void 0) {
			options = compare;
			compare = void 0;
		}
		var defaultCompare = function (a, b) { return a === b; };
		compare = compare || defaultCompare;
		options = options || {};
		var sorted = !!options.sorted;
		var orderCompare = options.orderCompare;
		function linearSearch(arr, k, comp) {
			for (var i = 0; i < arr.length; i++) {
				if (comp(arr[i], k)) {
					return i;
				}
			}
			return -1;
		}
		function binarySearch(arr, k, cmp) {
			var low = 0, high = arr.length - 1;
			while (low <= high) {
				var mid = (low + high) >> 1; // 位运算快速取整
				var item = arr[mid];
				var result = cmp(item, k);
				if (result === 0) {
					return mid;
				} else if (result < 0) {
					low = mid + 1;
				} else {
					high = mid - 1;
				}
			}
			return -1;
		}
		function getDefaultOrderCompare(equalComp) {
			if (equalComp === defaultCompare) {
				return function (a, b) {
					if (a < b) return -1;
					if (a > b) return 1;
					return 0;
				};
			}
			return null;
		}
		var len = array.length;
		if (len === 0) return -1;
		if (sorted) {
			var cmp = orderCompare || getDefaultOrderCompare(compare);
			if (cmp) {
				return binarySearch(array, key, cmp);
			}
		}
		return linearSearch(array, key, compare);
	}
	/**
	 * 创建一个自定义字典，支持任意类型的键，并允许自定义键的比较方式。有序。
	 * 内部使用数组存储键值对，查找默认采用线性扫描（若提供了外部的 find 函数可优化）。
	 * @constructor
	 */
	function Directory() {
		/**
		 * 内部键值对对象。
		 * @constructor
		 * @param {any} key - 键。
		 * @param {any} value - 值。
		 */
		function Pair(key, value) {
			/// <param name="key" type="any" />
			/// <param name="value" type="any" /> 
			this.key = key;
			this.value = value;
		}
		var pairs = [];
		/**
		 * 获取内部存储的键值对数组（只读）。
		 * @name Directory#pairs
		 * @type {Array<Pair>}
		 * @readonly
		 */
		Object.defineProperty(this, "pairs", {
			get: function () { return pairs; },
			enumerable: true
		});
		/**
		 * 获取字典中键值对的数量。
		 * @name Directory#length
		 * @type {number}
		 * @readonly
		 */
		Object.defineProperty(this, "length", {
			get: function () { return pairs.length; },
			enumerable: true
		});
		/**
		 * 键比较函数，用于判断两个键是否相等。
		 * 默认使用严格相等 (a, b) => a === b。
		 * @type {function(any, any): boolean}
		 */
		this.compare = function (a, b) { return a === b; };
		var self = this;
		function compareKey(a, b) {
			/// <param name="a" type="any" />
			/// <param name="b" type="any" />
			/// <returns type="boolean" />
			return (self.compare || function (a, b) { return a === b; })(a, b);
		}
		function findKey(key) {
			return find(pairs, key, function (a, b) {
				/// <param name="a" type="Pair" />
				/// <param name="b" type="any" />
				return compareKey(a.key, b);
			});
		}
		function isKeyExists(key) { return findKey(key) >= 0; }
		/**
		 * 获取指定键对应的 Pair 对象。
		 * @param {any} key - 要获取的键。
		 * @returns {any} 若键存在则返回对应的值，否则为 undefined。
		 */
		this.get = function (key) { try { return pairs[findKey(key)].value; } catch (e) { } };
		/**
		 * 设置键值对。若键已存在则更新值，否则新增。
		 * @param {any} key - 键。
		 * @param {any} value - 值。
		 */
		this.set = function (key, value) {
			var index = findKey(key);
			if (index >= 0) pairs[index].value = value;
			else pairs.push(new Pair(key, value));
		};
		/**
		 * 删除指定键的键值对。
		 * @param {any} key - 要删除的键。
		 * @returns {boolean} 若键存在并删除成功返回 true，否则 false。
		 */
		this.delete = function (key) {
			var index = findKey(key);
			if (index >= 0) pairs.splice(index, 1);
		};
		/**
		 * 返回所有键组成的数组。
		 * @returns {Array<any>} 键数组。
		 */
		this.keys = function () {
			var ret = new Array(pairs.length);
			pairs.forEach(function (item, index) {
				ret[index] = item.key;
			});
			return ret;
		};
		/**
		 * 返回所有值组成的数组。
		 * @returns {Array<any>} 值数组。
		 */
		this.values = function () {
			var ret = new Array(pairs.length);
			pairs.forEach(function (item, index) {
				ret[index] = item.value;
			});
			return ret;
		};
		/**
		 * 清空字典中的所有键值对。
		 */
		this.clear = function () { pairs.splice(0, pairs.length); };
		/**
		 * 检查字典中是否存在指定键。
		 * @param {any} key - 要检查的键。
		 * @returns {boolean}
		 */
		this.has = function (key) { return isKeyExists(key); };
		/**
		 * 遍历字典中的每个键值对，并执行回调函数。
		 * 回调函数接收参数 (Pair, index, ...args)。
		 * @param {function(Pair, index, ...args)} callback - 对每个键值对执行的函数。
		 * @param {any} [thisArg] - 执行 callback 时使用的 this 值。
		 */
		this.forEach = function (callback, thisArgs) {
			pairs.forEach.apply(pairs, arguments);
		};
		/**
		 * 返回一个包含所有键值对的数组，每个键值对表示为 [key, value]。
		 * @returns {Array<Array<any, any>>} 键值对数组。
		 */
		this.entries = function () {
			return pairs.map(function (pair) {
				return [pair.key, pair.value];
			});
		};
		/**
		 * 获取字典中键值对的数量（与 length 相同）。
		 * @name Directory#size
		 * @type {number}
		 * @readonly
		 */
		Object.defineProperty(this, "size", {
			get: function () { return pairs.length; },
			enumerable: true
		});
		/**
		 * 对字典的每个键值对执行映射函数，返回结果数组。
		 * 映射函数接收参数 (value, key, directory)，返回映射后的值。
		 * @param {function(any, any, Directory): any} callback - 映射函数。
		 * @param {any} [thisArg] - 执行 callback 时使用的 this 值。
		 * @returns {Array<any>} 映射结果数组。
		 */
		this.map = function (callback, thisArg) {
			var result = [];
			for (var i = 0; i < pairs.length; i++) {
				var pair = pairs[i];
				result.push(callback.call(thisArg, pair.value, pair.key, this));
			}
			return result;
		};
		/**
		 * 根据条件过滤字典中的键值对，返回一个新的 Directory 实例。
		 * 过滤函数接收参数 (value, key, directory)，返回布尔值表示是否保留。
		 * @param {function(any, any, Directory): boolean} callback - 过滤函数。
		 * @param {any} [thisArg] - 执行 callback 时使用的 this 值。
		 * @returns {Directory} 包含满足条件键值对的新字典。
		 */
		this.filter = function (callback, thisArg) {
			var newDir = new Directory();
			newDir.compare = this.compare; // 保持比较函数一致
			for (var i = 0; i < pairs.length; i++) {
				var pair = pairs[i];
				if (callback.call(thisArg, pair.value, pair.key, this)) {
					newDir.set(pair.key, pair.value);
				}
			}
			return newDir;
		};
		/**
		 * 对字典中的键值对进行累积归约，返回归约结果。
		 * 归约函数接收参数 (accumulator, value, key, directory)，返回新的累积值。
		 * @param {function(any, any, any, Directory): any} callback - 归约函数。
		 * @param {any} initialValue - 初始累积值。
		 * @returns {any} 归约最终结果。
		 */
		this.reduce = function (callback, initialValue) {
			var accumulator = initialValue;
			for (var i = 0; i < pairs.length; i++) {
				var pair = pairs[i];
				accumulator = callback(accumulator, pair.value, pair.key, this);
			}
			return accumulator;
		};
		/**
		 * 测试是否至少有一个键值对满足条件。
		 * 测试函数接收参数 (value, key, directory)，返回布尔值。
		 * @param {function(any, any, Directory): boolean} callback - 测试函数。
		 * @param {any} [thisArg] - 执行 callback 时使用的 this 值。
		 * @returns {boolean}
		 */
		this.some = function (callback, thisArg) {
			for (var i = 0; i < pairs.length; i++) {
				var pair = pairs[i];
				if (callback.call(thisArg, pair.value, pair.key, this)) return true;
			}
			return false;
		};
		/**
		 * 测试是否所有键值对都满足条件。
		 * 测试函数接收参数 (value, key, directory)，返回布尔值。
		 * @param {function(any, any, Directory): boolean} callback - 测试函数。
		 * @param {any} [thisArg] - 执行 callback 时使用的 this 值。
		 * @returns {boolean}
		 */
		this.every = function (callback, thisArg) {
			for (var i = 0; i < pairs.length; i++) {
				var pair = pairs[i];
				if (!callback.call(thisArg, pair.value, pair.key, this)) return false;
			}
			return true;
		};
		/**
		 * 查找第一个满足条件的值。
		 * 测试函数接收参数 (value, key, directory)，返回布尔值。
		 * @param {function(any, any, Directory): boolean} callback - 测试函数。
		 * @param {any} [thisArg] - 执行 callback 时使用的 this 值。
		 * @returns {any|undefined} 第一个满足条件的值，若无则返回 undefined。
		 */
		this.find = function (callback, thisArg) {
			for (var i = 0; i < pairs.length; i++) {
				var pair = pairs[i];
				if (callback.call(thisArg, pair.value, pair.key, this)) {
					return pair.value;
				}
			}
			return undefined;
		};
		/**
		 * 合并另一个字典或键值对数组到当前字典。
		 * 若 other 为 Directory 实例，则合并其所有键值对；
		 * 若 other 为数组，则预期格式为 [[key, value], ...]。
		 * @param {Directory|Array<Array<any, any>>} other - 要合并的数据源。
		 * @returns {Directory} 返回当前字典实例（支持链式调用）。
		 */
		this.merge = function (other) {
			if (other instanceof Directory) {
				other.pairs.forEach(function (pair) {
					this.set(pair.key, pair.value);
				}, this);
			} else if (Array.isArray(other)) {
				// 假设传入 [[key,value], ...] 格式
				other.forEach(function (item) {
					this.set(item[0], item[1]);
				}, this);
			}
			return this; // 支持链式调用
		};
		/**
		 * 克隆当前字典，返回一个独立的新实例。
		 * @returns {Directory} 克隆后的新字典。
		 */
		this.clone = function () {
			var newDir = new Directory();
			newDir.compare = this.compare;
			pairs.forEach(function (pair) {
				newDir.set(pair.key, pair.value);
			});
			return newDir;
		};
		/**
		 * 检查字典是否为空。
		 * @returns {boolean} 若字典中无任何键值对返回 true，否则 false。
		 */
		this.isEmpty = function () {
			return pairs.length === 0;
		};
		/**
		 * 将字典转换为普通 JavaScript 对象。
		 * 注意：键会被自动转换为字符串，若键为非字符串可能导致属性名意外。
		 * @returns {Object} 普通对象。
		 */
		this.toObject = function () {
			var obj = {};
			for (var i = 0; i < pairs.length; i++) {
				var pair = pairs[i];
				obj[pair.key] = pair.value; // 注意：对象键会自动转为字符串
			}
			return obj;
		};
		/**
		 * 将通常对象字典转换为 Directory
		 * 注意：若不符合要求会发生异常
		 * @returns {Object} 字典对象
		 */
		this.build = function (dict) {
			var keys = Object.keys(dict);
			this.clear();
			pairs.length = keys.length;
			keys.forEach(function (key, index) {
				pairs[index] = new Pair(key, dict[key]);
			});
			return this;
		}
	}
	global.find = find;
	global.Directory = Directory;
})(this);