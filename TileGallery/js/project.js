/// <reference path="//Microsoft.WinJS.2.0/js/base.js" />
(function (global) {
	"use strict";
	if (typeof WinJS === "undefined" || typeof WinJS.Promise === "undefined") {
		if (typeof WinJS === "undefined") {
			global.WinJS = {};
		}
		global.WinJS.Promise = Promise;
	}
	var wrt = Windows;
	var storage = wrt.Storage;
	var localFolder = storage.ApplicationData.current.localFolder;
	var LOCK_FOLDER = "Lock";
	var LOCK_TIMEOUT = 15000;
	function randomDelay() {
		return 50 + Math.floor(Math.random() * 150);
	}
	function getLockFolder() {
		return localFolder.createFolderAsync(
			LOCK_FOLDER,
			storage.CreationCollisionOption.openIfExists
		);
	}
	function isExpired(file) {

		return file.getBasicPropertiesAsync().then(function (prop) {

			var createTime = prop.dateModified.getTime();
			var now = Date.now();

			return (now - createTime) > LOCK_TIMEOUT;

		});
	}
	function tryCreateLock(folder, name) {

		return folder.createFileAsync(
			name + ".lock",
			storage.CreationCollisionOption.failIfExists
		);

	}
	function waitLock(folder, name) {

		function attempt() {

			return tryCreateLock(folder, name).then(

				function (file) {
					return file;
				},

				function () {

					return folder.getFileAsync(name + ".lock")

					.then(function (file) {

						return isExpired(file).then(function (expired) {

							if (expired) {

								return file.deleteAsync().then(function () {
									return attempt();
								});

							}

							return WinJS.Promise
								.timeout(randomDelay())
								.then(attempt);

						});

					}, function () {

						return WinJS.Promise
							.timeout(randomDelay())
							.then(attempt);

					});

				}

			);

		}
		return attempt();
	}
	var _queue = {};
	global.FileLock = {
		/**
		 * 获取锁
		 * @param {String} name
		 * @returns {WinJS.Promise<Windows.Storage.StorageFile>}
		 */
		lock: function (name) {

			if (!_queue[name]) {
				_queue[name] = WinJS.Promise.as();
			}

			var p = _queue[name].then(function () {

				return getLockFolder().then(function (folder) {

					return waitLock(folder, name);

				});

			});

			// 关键：保证队列继续
			_queue[name] = p.then(function () { }, function () { });

			return p;

		},
		/**
		 * 释放锁
		 * @param {Windows.Storage.StorageFile} file
		 * @returns {WinJS.Promise}
		 */
		unlock: function (file) {

			if (!file) return WinJS.Promise.as();

			return file.deleteAsync().then(null, function () { });

		}
	};
})(this);
(function (global) {
	"use strict";
	if (typeof WinJS === "undefined" || typeof WinJS.Promise === "undefined") {
		if (typeof WinJS === "undefined") {
			global.WinJS = {};
		}
		global.WinJS.Promise = Promise;
	}
	var wrt = Windows;
	/**
	 * 项目类型枚举。
	 *
	 * @readonly
	 * @enum {string}
	 */
	var projectType = {
		/** 单磁贴项目 */
		single: "single",
		/** 多磁贴项目 */
		multiple: "multi"
	};
	/**
	 * 磁贴尺寸枚举。
	 *
	 * @readonly
	 * @enum {string}
	 */
	var tileSize = {
		/** 中等尺寸磁贴 */
		medium: "medium",
		/** 宽尺寸磁贴 */
		wide: "wide",
		/** 大尺寸磁贴 */
		large: "large"
	};
	var projectStatus = {
		normal: "normal",
		editing: "editing",
		processing: "processing"
	};
	var localFolder = wrt.Storage.ApplicationData.current.localFolder;
	function openOrCreateFolder (folderName, rootFolder) {
		if (rootFolder === null || typeof rootFolder === "undefined") rootFolder = localFolder;
		return rootFolder.createFolderAsync (
			folderName,
			Windows.Storage.CreationCollisionOption.openIfExists
		);
	}
	function openFolder (folderName, rootFolder) {
		if (rootFolder === null || typeof rootFolder === "undefined") rootFolder = localFolder;
		return rootFolder.getFolderAsync (folderName);
	}
	function openOrCreateFile (fileName, rootFolder) {
		if (rootFolder === null || typeof rootFolder === "undefined") rootFolder = localFolder;
		return rootFolder.createFileAsync (
			fileName,
			Windows.Storage.CreationCollisionOption.openIfExists
		);
	}
	function openFile (fileName, rootFolder) {
		if (rootFolder === null || typeof rootFolder === "undefined") rootFolder = localFolder;
		return rootFolder.getFileAsync (fileName);
	}
	function getProjectsStoreFolder () { return openOrCreateFolder ("Projects");}
	function getTempProjectsStoreFolder () {return openOrCreateFolder ("TempProjects");}
	function getProjectFolder (id) {
		return getProjectsStoreFolder ().then (function (folder) {
			return openOrCreateFolder(id, folder);
		});
	}
	function getTempProjectFolder (id) {
		return getTempProjectsStoreFolder ().then (function (folder) {
			return openOrCreateFolder(id, folder);
		});
	}
	function openOrCreateProjectFolder(id) {
		return getProjectsStoreFolder().then(function (folder) {
			return openOrCreateFolder(id, folder);
		});
	}
	function openOrCreateTempProjectFolder(id) {
		return getTempProjectsStoreFolder().then(function (folder) {
			return openOrCreateFolder(id, folder);
		});
	}
	function getFileTextContent(file) {
		return Windows.Storage.FileIO.readTextAsync(file);
	}
	Object.freeze(projectType);
	Object.freeze(tileSize);
	/**
	 * 表示一个图像数据项。
	 *
	 * @class
	 * @constructor
	 * @param {Object} [init] 初始化对象，具有 path, scale, offset, datas 这些成员
	 * @param {string} init.path 图片路径
	 * @param {string} init.scale 缩放比例
	 * @param {string} init.offset 偏移量
	 * @param {Array} init.datas 图片数据，建议格式为 [<row(y)] [<column(x)] [<size:TileSize>] = imageUrl:string
	 */
	function ImageItem(init) {
		/**
		 * 图片文件路径
		 * @type {string}
		 */
		this.path = "";
		/**
		 * 图片缩放比例
		 * @type {string|number}
		 */
		this.scale = "";
		/**
		 * 图片偏移信息
		 * @type {string|{x: number, y: number}}
		 */
		this.offset = "";
		/**
		 * 图片数据。对于多磁贴，建议格式为 [<row(y)] [<column(x)] [<size:TileSize>] = {name: , url: }
		 * 对于单磁贴，建议格式为 [<size:TileSize>] = {name: , url: }
		 * @type {Array}
		 */
		this.datas = [];
		try {
			if (!init) return;
			var classKeys = Object.keys(this);
			var initKeys = Object.keys(init);
			classKeys.forEach(function (ck) {
				if (initKeys.indexOf(ck) >= 0) {
					this[ck] = init[ck];
				}
			}.bind(this));
		} catch (e) { }
	}
	/**
	 * @typedef {Object} TileDataForSingle
	 * @class
	 * @constructor
	 * @param {Object} [init] 初始化对象，可以包含 scale, offset, name, url 属性。
	 * @property {string|number} scale 图片缩放比例
	 * @property {string|{x: number, y: number}} offset 图片偏移信息
	 * @property {string} name 生成后的图片文件名
	 * @property {string} url 生成后的图片文件 URL
	 */
	function TileDataForSingle(init) {
		/**
		 * 图片缩放比例
		 * @type {string|number}
		 */
		this.scale = "";
		/**
		 * 图片偏移信息
		 * @type {string|{x: number, y: number}}
		 */
		this.offset = "";
		/**
		 * 生成后的图片文件名
		 * @type {string}
		 */
		this.name = "";
		/**
		 * 生成后的图片文件 URL
		 * @type {string}
		 */
		this.url = "";
		try {
			if (!init) return;
			var classKeys = Object.keys(this);
			var initKeys = Object.keys(init);
			classKeys.forEach(function (ck) {
				if (initKeys.indexOf(ck) >= 0) {
					this[ck] = init[ck];
				}
			}.bind(this));
		} catch (e) { }
	}
	/**
	 * 单磁贴图像数据项。
	 * 用于存储单个磁贴项目中，不同尺寸磁贴对应的图像数据。
	 * @class
	 * @constructor
	 * @param {Object} [init] 初始化对象，可以包含 path 和 tiles 属性。
	 * @param {string} [init.path] 图片文件路径。
	 * @param {Object.<Gallery.TileSize, TileDataForSingle>} [init.tiles] 各尺寸磁贴的数据。
	 */
	function ImageItemSingle(init) {
		/**
		 * 图片文件路径
		 * @type {string}
		 */
		this.path = "";
		/**
		 * 各尺寸磁贴的数据映射。
		 * 键为 Gallery.TileSize 枚举值（medium / wide / large）。
		 * @type {Object.<Gallery.TileSize, TileDataForSingle>}
		 */
		this.tiles = {};
		const tileSizeKeys = [tileSize.medium, tileSize.wide, tileSize.large];
		tileSizeKeys.forEach(function (key, index) {
			this.tiles[key] = new TileDataForSingle();
		}.bind(this));
		try {
			if (!init) return;
			var classKeys = Object.keys(this);
			var initKeys = Object.keys(init);
			classKeys.forEach(function (ck) {
				if (initKeys.indexOf(ck) >= 0) {
					this[ck] = init[ck];
				}
			}.bind (this));
		} catch (e) { }
	}
	ImageItem.Multiple = ImageItem;
	ImageItem.Single = ImageItemSingle;
	ImageItemSingle.TileData = TileDataForSingle;
	/**
	 * 图像数据分片管理器。
	 *
	 * 采用分片存储策略：
	 * - index.json 记录元数据
	 * - partX.json 存储真实数据数组
	 *
	 * @class
	 * @constructor
	 * @param {string|number} _id 项目 ID
	 */
	function ImageManager(_id) {
		var id = _id;
		const MAX_PARTLENGTH = 200;
		const COMMON_PARTLENGTH = 100;
		const MAX_CACHE_PARTS = 5;
		const WRITE_DELAY = 200;
		function getProjectFolder() {
			return openOrCreateProjectFolder(id);
		}
		function getDataFolder() {
			return getProjectFolder().then(function (f) {
				return openOrCreateFolder("ImageData", f);
			});
		}
		function getIndexFolder() {
			return getProjectFolder().then(function (f) {
				return openOrCreateFolder("ImageIndex", f);
			});
		}
		function getIndexFile() {
			return getIndexFolder().then(function (f) {
				return openOrCreateFile("index.json", f);
			});
		}
		function getPartFile(name) {
			return getIndexFolder().then(function (f) {
				return openOrCreateFile(name, f);
			});
		}
		var _lock = WinJS.Promise.as();
		function enqueue(action) {
			_lock = _lock.then(action, action);
			return _lock;
		}
		var _indexCache = null;
		var _indexDirty = false;
		function loadIndex() {
			if (_indexCache)
				return WinJS.Promise.as(_indexCache);
			return getIndexFile()
				.then(function (file) {
					return Windows.Storage.FileIO.readTextAsync(file);
				})
				.then(function (txt) {
					_indexCache = txt ? JSON.parse(txt) : { length: 0, parts: [] };
					return _indexCache;
				});
		}
		function markIndexDirty() {
			_indexDirty = true;
			scheduleFlush();
		}
		var _partCache = {};
		var _lru = [];
		function touch(name) {
			var i = _lru.indexOf(name);
			if (i !== -1) _lru.splice(i, 1);
			_lru.push(name);
			if (_lru.length > MAX_CACHE_PARTS) {
				var old = _lru.shift();
				flushPartIfDirty(old);
				delete _partCache[old];
			}
		}
		function loadPart(name) {
			if (_partCache[name]) {
				touch(name);
				return WinJS.Promise.as(_partCache[name].data);
			}
			return getPartFile(name)
				.then(function (file) {
					return Windows.Storage.FileIO.readTextAsync(file);
				})
				.then(function (txt) {
					var arr = txt ? JSON.parse(txt) : [];
					_partCache[name] = { data: arr, dirty: false };
					touch(name);
					return arr;
				});
		}
		function markPartDirty(name) {
			_partCache[name].dirty = true;
			scheduleFlush();
		}
		function flushPartIfDirty(name) {
			var e = _partCache[name];
			if (!e || !e.dirty) return WinJS.Promise.as();
			e.dirty = false;
			return getPartFile(name)
				.then(function (file) {
					return Windows.Storage.FileIO.writeTextAsync(
						file,
						JSON.stringify(e.data)
					);
				});
		}
		var _timer = null;
		function scheduleFlush() {
			if (_timer) clearTimeout(_timer);

			_timer = setTimeout(function () {
				flushAll();
			}, WRITE_DELAY);
		}
		function flushAll() {
			var p = WinJS.Promise.as();
			if (_indexDirty) {
				_indexDirty = false;
				p = p.then(function () {
					return getIndexFile().then(function (file) {
						return Windows.Storage.FileIO.writeTextAsync(
							file,
							JSON.stringify(_indexCache)
						);
					});
				});
			}
			Object.keys(_partCache).forEach(function (k) {
				p = p.then(function () {
					return flushPartIfDirty(k);
				});
			});
			return p;
		}
		function locate(index) {
			return loadIndex().then(function (meta) {
				if (index < 0 || index >= meta.length)
					throw "Index out of range";
				var acc = 0;
				for (var i = 0; i < meta.parts.length; i++) {
					var p = meta.parts[i];
					if (index < acc + p.count) {
						return {
							meta: meta,
							partIndex: i,
							offset: index - acc
						};
					}
					acc += p.count;
				}
			});
		}
		function ensureFirstPart(meta) {
			if (meta.parts.length === 0)
				meta.parts.push({ file: "part0.json", count: 0 });
		}
		function splitPart(meta, partIndex, arr) {
			if (arr.length <= MAX_PARTLENGTH) return;
			var newArr = arr.splice(COMMON_PARTLENGTH);
			var name = "part" + Date.now() + ".json";
			meta.parts.splice(partIndex + 1, 0, {
				file: name,
				count: newArr.length
			});
			meta.parts[partIndex].count = arr.length;
			_partCache[name] = { data: newArr, dirty: true };
			touch(name);
			markIndexDirty();
		}
		/**
		 * 获取图像总数量。
		 *
		 * @returns {WinJS.Promise<number>}
		 * Promise resolve 为总长度
		 */
		this.length = function () {
			return loadIndex().then(function (m) { return m.length; });
		};
		/**
		 * 根据索引获取图像数据。
		 *
		 * @param {number} index 索引
		 * @returns {WinJS.Promise<Object>}
		 * 若索引越界将抛出异常
		 */
		this.at = function (index) {
			return enqueue(function () {
				return locate(index).then(function (info) {
					var name = info.meta.parts[info.partIndex].file;
					return loadPart(name).then(function (arr) {
						return (arr[info.offset]);
					});
				});
			});
		};
		/**
		 * 设置指定索引的数据。
		 *
		 * @param {number} index 图像索引
		 * @param {ImageItem|Object} value 图像数据
		 * @returns {WinJS.Promise<void>} Promise resolve 表示写入完成
		 */
		this.set = function (index, value) {
			return enqueue(function () {
				return locate(index).then(function (info) {
					var name = info.meta.parts[info.partIndex].file;
					return loadPart(name).then(function (arr) {
						arr[info.offset] = value;
						markPartDirty(name);
					});
				});
			});
		};
		/**
		 * 向集合尾部添加图像数据。
		 *
		 * 自动更新索引、分片、缓存。
		 *
		 * @param {ImageItem|Object} value 图像对象
		 * @returns {WinJS.Promise<void>} Promise resolve 表示写入完成
		 */
		this.push = function (value) {
			return enqueue(function () {
				return loadIndex().then(function (meta) {
					ensureFirstPart(meta);
					var last = meta.parts[meta.parts.length - 1];
					return loadPart(last.file).then(function (arr) {
						arr.push(value);
						last.count++;
						meta.length++;

						markPartDirty(last.file);
						markIndexDirty();
						splitPart(meta, meta.parts.length - 1, arr);
					});
				});
			});
		};
		/**
		 * 移除集合尾部数据。
		 *
		 * @returns {WinJS.Promise<ImageItem>} Promise resolve 为被移除的 ImageItem
		 */
		this.pop = function () {
			return enqueue(function () {
				return loadIndex().then(function (meta) {
					if (meta.length === 0) return null;
					return locate(meta.length - 1).then(function (info) {
						var name = info.meta.parts[info.partIndex].file;
						return loadPart(name).then(function (arr) {
							var val = arr.pop();
							info.meta.parts[info.partIndex].count--;
							meta.length--;
							markPartDirty(name);
							markIndexDirty();
							return val;
						});
					});
				});
			});
		};
		/**
		 * 遍历所有数据。
		 *
		 * @param {function(ImageItem, number, Array):void} cb 回调函数
		 *   - 参数：
		 *       - item {ImageItem} 当前遍历项
		 *       - index {number} 当前索引
		 *       - array {Array} 当前数组（只读）
		 *   - 返回值：void
		 * @returns {WinJS.Promise<void>} Promise resolve 遍历完成
		 */
		this.forEach = function (cb) {
			return this.toArray().then(function (arr) {
				arr.forEach(cb);
			});
		};
		/**
		 * 映射所有数据生成新数组。
		 *
		 * @param {function(ImageItem, number, Array):*} cb 回调函数
		 *   - 参数：
		 *       - item {ImageItem} 当前遍历项
		 *       - index {number} 当前索引
		 *       - array {Array} 当前数组
		 *   - 返回值：任意类型，作为新数组元素
		 * @returns {WinJS.Promise<Array>} Promise resolve 为映射后的数组
		 */
		this.map = function (cb) {
			return this.toArray().then(function (arr) {
				return arr.map(cb); 
			});
		};
		/**
		 * 过滤数据生成新数组。
		 *
		 * @param {function(ImageItem, number, Array):boolean} cb 回调函数
		 *   - 参数：
		 *       - item {ImageItem} 当前遍历项
		 *       - index {number} 当前索引
		 *       - array {Array} 当前数组
		 *   - 返回值：boolean，true 表示保留该项
		 * @returns {WinJS.Promise<Array>} Promise resolve 为过滤后的数组
		 */
		this.filter = function (cb) {
			return this.toArray().then(function (arr) {
				return arr.filter(cb);
			});
		};
		/**
		 * 检查是否有至少一个元素满足条件。
		 *
		 * @param {function(ImageItem, number, Array):boolean} cb 回调函数
		 *   - 参数同 filter
		 *   - 返回值：boolean
		 * @returns {WinJS.Promise<boolean>} Promise resolve 为 true/false
		 */
		this.some = function (cb) {
			return this.toArray().then(function (arr) {
				return arr.some(cb);
			});
		};
		/**
		 * 检查所有元素是否都满足条件。
		 *
		 * @param {function(ImageItem, number, Array):boolean} cb 回调函数
		 *   - 参数同 filter
		 *   - 返回值：boolean
		 * @returns {WinJS.Promise<boolean>} Promise resolve 为 true/false
		 */
		this.every = function (cb) {
			return this.toArray().then(function (arr) {
				return arr.every(cb);
			});
		};
		/**
		 * 对数组执行累加操作。
		 *
		 * @param {function(accumulator:*, currentValue:ImageItem, index:number, array:Array):*} cb 回调函数
		 *   - 参数：
		 *       - accumulator {*} 累加器
		 *       - currentValue {ImageItem} 当前遍历项
		 *       - index {number} 当前索引
		 *       - array {Array} 当前数组
		 *   - 返回值：新的累加器
		 * @param {*} init 初始累加器值
		 * @returns {WinJS.Promise<*>} Promise resolve 为最终累加结果
		 */
		this.reduce = function (cb, init) {
			return this.toArray().then(function (arr) {
				return arr.reduce(cb, init);
			});
		};
		/**
		 * 获取指定元素的索引。
		 *
		 * @param {ImageItem} value 元素
		 * @returns {WinJS.Promise<number>} Promise resolve 为索引，找不到返回 -1
		 */
		this.indexOf = function (value) {
			return this.toArray().then(function (arr) {
				return arr.indexOf(value);
			});
		};
		/**
		 * 获取指定元素的最后索引。
		 *
		 * @param {ImageItem} value 元素
		 * @returns {WinJS.Promise<number>} Promise resolve 为索引，找不到返回 -1
		 */
		this.lastIndexOf = function (value) {
			return this.toArray().then(function (arr) {
				return arr.lastIndexOf(value);
			});
		};
		/**
		 * 检查集合是否包含指定元素。
		 *
		 * @param {ImageItem} value 元素
		 * @returns {WinJS.Promise<boolean>} Promise resolve 为 true/false
		 */
		this.includes = function (value) {
			return this.indexOf(value).then(function (i) {
				return i !== -1;
			});
		};
		/**
		 * 数组式 splice 操作。
		 *
		 * 注意：
		 * - 内部会清空后重新写入
		 * - 性能开销较大
		 *
		 * @param {number} start 起始索引
		 * @param {number} deleteCount 删除数量
		 * @param {...*} items 插入项
		 * @returns {WinJS.Promise<Array>} 被删除的数组
		 */
		this.splice = function (start, deleteCount) {
			var items = Array.prototype.slice.call(arguments, 2);
			var self = this;
			return enqueue(function () {
				return self.toArray().then(function (arr) {
					var removed = arr.splice.apply(arr, arguments);
					return self.clear().then(function () {
						var p = WinJS.Promise.as();
						arr.forEach(function (v) {
							p = p.then(function () {
								return self.push(v);
							});
						});
						return p.then(function () {
							return removed;
						});
					});
				});
			});
		};
		/**
		 * 清空集合。
		 *
		 * @returns {WinJS.Promise<void>} Promise resolve 表示清空完成
		 */
		this.clear = function () {
			return enqueue(function () {
				_indexCache = { length: 0, parts: [] };
				_partCache = {};
				_lru = [];
				markIndexDirty();
			});
		};
		/**
		 * 将所有分片数据合并为数组。
		 *
		 * 注意：
		 * - 会加载所有分片
		 * - 大数据量下可能占用较多内存
		 *
		 * @returns {WinJS.Promise<Array>}
		 */
		this.toArray = function () {
			return loadIndex().then(function (meta) {
				var result = [];
				var p = WinJS.Promise.as();
				meta.parts.forEach(function (part) {
					p = p.then(function () {
						return loadPart(part.file).then(function (arr) {
							result = result.concat(arr);
						});
					});

				});
				return p.then(function () {
					return result;
				});
			});
		};
		/**
		 * 强制将所有缓存写入磁盘。
		 *
		 * @returns {WinJS.Promise<void>}
		 */
		this.flush = function () {
			return enqueue(function () {
				return flushAll();
			});
		};
		/**
		 * 删除指定索引的元素。
		 *
		 * @param {number} index 要删除的索引
		 * @returns {WinJS.Promise<ImageItem>} 被删除的元素
		 */
		this.removeAt = function (index) {
			var self = this;
			return enqueue(function () {
				return locate(index).then(function (info) {
					var name = info.meta.parts[info.partIndex].file;
					return loadPart(name).then(function (arr) {
						var removed = arr.splice(info.offset, 1)[0];
						info.meta.parts[info.partIndex].count--;
						info.meta.length--;
						markPartDirty(name);
						markIndexDirty();

						// 如果该分片为空且不是唯一分片，可以删除该分片
						if (arr.length === 0 && info.meta.parts.length > 1) {
							_partCache[name] = null;
							info.meta.parts.splice(info.partIndex, 1);
							markIndexDirty();
						}

						return removed;
					});
				});
			});
		};
		/**
		 * 移动指定索引的元素。
		 *
		 * @param {number} from 原索引
		 * @param {number} to 目标索引
		 * @returns {WinJS.Promise<void>}
		 */
		this.move = function (from, to) {
			var self = this;
			return enqueue(function () {
				if (from === to) return;
				return loadIndex().then(function (meta) {
					if (from < 0 || from >= meta.length)
						throw "Index out of range";
					if (to < 0 || to >= meta.length)
						throw "Index out of range";
					if (from < to) to--;
					var movedItem = null;
					return locate(from)
						.then(function (info) {
							var name = info.meta.parts[info.partIndex].file;
							return loadPart(name).then(function (arr) {
								movedItem = arr.splice(info.offset, 1)[0];
								info.meta.parts[info.partIndex].count--;
								markPartDirty(name);
							});
						})
						.then(function () {
							return locate(to);
						})
						.then(function (info) {
							var name = info.meta.parts[info.partIndex].file;
							return loadPart(name).then(function (arr) {
								arr.splice(info.offset, 0, movedItem);
								info.meta.parts[info.partIndex].count++;
								markPartDirty(name);
							});
						});
				});
			});
		};
		/**
		 * 在指定索引插入元素。
		 *
		 * @param {number} index 插入位置
		 * @param {ImageItem|Object} value 图像对象
		 * @returns {WinJS.Promise<void>}
		 */
		this.insert = function (index, value) {
			var self = this;
			return enqueue(function () {
				return loadIndex().then(function (meta) {
					if (index < 0 || index > meta.length)
						throw "Index out of range";
					ensureFirstPart(meta);

					// 尾部插入
					if (index === meta.length) {
						var last = meta.parts[meta.parts.length - 1];
						return loadPart(last.file).then(function (arr) {
							arr.push(value);
							last.count++;
							meta.length++;
							markPartDirty(last.file);
							markIndexDirty();
							splitPart(meta, meta.parts.length - 1, arr);
						});
					}

					return locate(index).then(function (info) {
						var name = info.meta.parts[info.partIndex].file;
						return loadPart(name).then(function (arr) {
							arr.splice(info.offset, 0, value);
							info.meta.parts[info.partIndex].count++;
							info.meta.length++;
							markPartDirty(name);
							markIndexDirty();
							splitPart(info.meta, info.partIndex, arr);
						});
					});
				});
			});
		};
		/**
		 * 获取子数组。
		 *
		 * @param {number} startIndex 起始索引
		 * @param {number} length 需要获取的数量
		 * @param {boolean} [loop=false] 是否循环读取
		 * @param {number} [loopCount=1] 最大循环次数
		 * @returns {WinJS.Promise<Array>} Promise resolve 为结果数组
		 */
		this.getRange = function (startIndex, length, loop, loopCount) {
			var self = this;
			if (typeof loop === "undefined") loop = false;
			if (typeof loopCount === "undefined") loopCount = 1;

			return enqueue(function () {
				return loadIndex().then(function (meta) {

					var result = [];
					var size = meta.length;

					if (size === 0 || length <= 0)
						return result;

					var index = startIndex;
					var cycles = 0;

					function readAt(i) {
						return locate(i).then(function (info) {
							var name = info.meta.parts[info.partIndex].file;
							return loadPart(name).then(function (arr) {
								return (arr[info.offset]);
							});
						});
					}

					function next() {

						if (result.length >= length)
							return WinJS.Promise.as(result);

						if (index >= size) {

							if (!loop)
								return WinJS.Promise.as(result);

							cycles++;
							if (cycles >= loopCount)
								return WinJS.Promise.as(result);

							index = 0;
						}

						return readAt(index).then(function (item) {
							result.push(item);
							index++;
							return next();
						});
					}

					return next();
				});
			});
		};
		/**
		 * 获取数据文件夹路径。
		 *
		 * @returns {WinJS.Promise<Windows.Storage.StorageFolder>} Promise resolve 为存储文件夹对象
		 */
		this.dataFolder = function () { return getDataFolder(); };
		/**
		 * 获取索引文件夹路径。
		 *
		 * @returns {WinJS.Promise<Windows.Storage.StorageFolder>} Promise resolve 为存储文件夹对象
		 */
		this.indexFolder = function () { return getIndexFolder(); };
	}
	/**
	 * 初始化 ImageManager 实例。
	 * @static
	 * @param {string|number} _id - 项目 ID
	 * @returns {ImageManager}
	 */
	ImageManager.init = function (_id) { return new ImageManager(_id); }
	/**
	 * 磁贴数据管理器。
	 *
	 * 存储文件：
	 * tiles.json
	 *
	 * @class
	 * @constructor
	 * @param {string|number} _id 项目 ID
	 */
	function TileManager(_id) {
		const filename = "tiles.json";
		var id = _id;
		function getTilesDataFile() {
			return getProjectFolder(id).then(function (folder) {
				return openOrCreateFile(filename, folder);
			});
		}
		function getTilesData() {
			return getTilesDataFile().then(function (file) {
				return getFileTextContent(file);
			}).then(function (content) {
				try {
					return JSON.parse(content) || [];
				} catch (e) {
					return [];
				}
			});
		}
		/**
		 * 磁贴数据数组，建议存储：
		 * 对于多磁贴，建议格式为 [<row(y)] [<column(x)] = tileId:string
		 * 对于单磁贴，建议格式为 [0] [0] = tileId:string
		 * @type {Array}
		 */
		this.datas = [];
		var self = this;
		/**
		 * 读取磁贴数据。
		 *
		 * @returns {WinJS.Promise<TileManager>}
		 */
		this.open = function () {
			return getTilesData().then(function (data) {
				self.datas = data;
				return self;
			});
		};
		/**
		 * 保存磁贴数据到磁盘。
		 *
		 * @returns {WinJS.Promise<void>}
		 */
		this.save = function () {
			return getTilesDataFile().then(function (file) {
				return Windows.Storage.FileIO.writeTextAsync(file, JSON.stringify(self.datas));
			});
		};
	}
	/**
	 * 初始化 TileManager 实例。
	 * @static
	 * @param {string|number} _id - 项目 ID
	 * @returns {TileManager}
	 */
	TileManager.init = function (_id) { return new TileManager(_id); };
	/**
	 * 磁贴项目基类。
	 *
	 * @class
	 * @constructor
	 * @param {string|number} _id 项目 ID
	 * @param {string} _type 项目类型
	 */
	function TileProject(_id, _type, _projectFolder) {
		var id = _id;
		Object.defineProperty(this, "id", {
			get: function () { return id; },
			enumerable: true
		});
		/**
		 * 项目名称
		 * @type {string}
		 */
		this.name = "";
		/**
		 * 项目描述
		 * @type {string}
		 */
		this.description = "";
		/**
		 * 磁贴背景颜色
		 * @type {string}
		 */
		this.backgroundColor = "";
		/**
		 * 时钟周期，单位为分钟。至少为 15 分钟（因为限制就是如此）
		 * @type {number}
		 */
		this.cycleDelay = 15;
		switch (_type) {
			case projectType.single: 
			case projectType.multiple:
				break;
			default: 
				throw "Error: invalid project type.";
		}
		this._type = _type;
		Object.defineProperty(this, "type", {
			get: function () { return this._type; },
			enumerable: true
		});
		this.status = "";
		this.getStatus = function () {
			return this.status || projectStatus.normal;
		};
		this.isProcessing = function () {
			return this.status == projectStatus.processing;
		}
		/**
		 * 获取图像管理器
		 * @returns {ImageManager}
		 */
		this.getImageManager = function () { return ImageManager.init(this.id); };
		/**
		 * 获取磁贴管理器
		 * @returns {TileManager}
		 */
		this.getTileManager = function () { return TileManager.init(this.id); };
		/**
		 * 保存项目元数据。
		 *
		 * @returns {WinJS.Promise<void>}
		 */
		this.save = function () {
			var self = this;
			return getProjectFolder(id).then(function (folder) {
				return openOrCreateFile("project.json", folder);
			}).then (function (file) {
				var jsonstr = JSON.stringify(self);
				return Windows.Storage.FileIO.writeTextAsync(file, jsonstr);
			});
		};
	}
	/**
	 * 多磁贴项目。
	 *
	 * @class
	 * @extends TileProject
	 */
	function MultipleTileProject(_id) {
		TileProject.call(this, _id, projectType.multiple);
		/**
		 * 磁贴行数
		 * @type {number}
		 */
		this.row = 1; // 磁贴行数
		/**
		 * 磁贴列数
		 * @type {number}
		 */
		this.column = 1; // 磁贴列数
		/**
		 * 磁贴尺寸信息二维数组
		 * 存储数据建议：[<row(y)] [<column(x)] = tileSize:TileSize。如果该处无磁贴以 void 0|null|""|"none" 来代替
		 * @type {Array<Array>}
		 */
		this.tilesSize = []; // 存储磁贴的位置和尺寸。[<row(y)>] [<column(x)>]
	}
	/**
	 * 单磁贴项目。
	 *
	 * @class
	 * @extends TileProject
	 */
	function SingleTileProject(_id) {
		TileProject.call(this, _id, projectType.single);
		/**
		 * 是否显示磁贴显示名称
		 * @type {boolean}
		 */
		this.showDisplayName = true;
		/**
		 * 前景显示颜色：为真时显示深色，否则为浅色。
		 * @type {boolean}
		 */
		this.foregroundText = false; 
		/**
		 * 是否显示徽章
		 * @type {boolean}
		 */
		this.showBadge = false;
	}
	MultipleTileProject.prototype = Object.create(TileProject.prototype);
	MultipleTileProject.prototype.constructor = MultipleTileProject;
	SingleTileProject.prototype = Object.create(TileProject.prototype);
	SingleTileProject.prototype.constructor = SingleTileProject;
	/**
	 * 打开项目文件并返回对应类型的实例。
	 * @static
	 * @param {string|number} id - 项目 ID
	 * @returns {WinJS.Promise<TileProject>}
	 */
	TileProject.open = function (id) {
		return getProjectFolder(id).then(function (folder) {
			return openOrCreateFile("project.json", folder);
		}).then (function (file) {
			return getFileTextContent(file);
		}).then (function (content) {
			var json = JSON.parse(content);
			var ret = null;
			switch (json.type) {
				case projectType.single: {
					ret = new SingleTileProject(json.id);
					ret.showDisplayName = json.showDisplayName;
					ret.foregroundText = json.foregroundText;
					ret.showBadge = json.showBadge;
				} break;
				case projectType.multiple: {
					ret = new MultipleTileProject(json.id);
					ret.row = parseInt (json.row);
					ret.column = parseInt (json.column);
					ret.tilesSize = json.tilesSize;
				} break;
			}
			ret.name = json.name;
			ret.description = json.description;
			ret.backgroundColor = json.backgroundColor;
			ret.status = json.status || projectStatus.normal;
			return ret;
		});
	};
	/**
	 * 打开单磁贴项目。
	 * @param {string|number} id - 项目 ID。
	 * @returns {WinJS.Promise<SingleTileProject>} 返回 Promise，成功时返回 SingleTileProject 实例，若项目类型不匹配则拒绝。
	 */
	SingleTileProject.open = function (id) {
		/// <signature helpKeyword="SingleTileProject.open">
		/// <summary>打开一个单磁贴项目。</summary>
		/// <param name="id" type="String|Number">项目 ID。</param>
		/// <returns type="WinJS.Promise" locid="SingleTileProject.open_returnValue">
		/// 返回一个 Promise，成功时返回 SingleTileProject 实例，如果项目类型不匹配则拒绝。
		/// </returns>
		/// </signature>
		return TileProject.open(id).then(function (ret) {
			/// <param name="ret" type="SingleTileProject" />
			if (ret.type == projectType.single) return ret;
			else return WinJS.Promise.wrapError("This project isn't a single tile project.");
		});
	};
	/**
	 * 打开多磁贴项目。
	 * @param {string|number} id - 项目 ID。
	 * @returns {WinJS.Promise<MultipleTileProject>} 返回 Promise，成功时返回 MultipleTileProject 实例，若项目类型不匹配则拒绝。
	 */
	MultipleTileProject.open = function (id) {
		/// <signature helpKeyword="MultipleTileProject.open">
		/// <summary>打开一个多磁贴项目。</summary>
		/// <param name="id" type="String|Number">项目 ID。</param>
		/// <returns type="WinJS.Promise" locid="MultipleTileProject.open_returnValue">
		/// 返回一个 Promise，成功时返回 MultipleTileProject 实例，如果项目类型不匹配则拒绝。
		/// </returns>
		/// </signature>
		return TileProject.open(id).then(function (ret) {
			/// <param name="ret" type="MultipleTileProject" />
			if (ret.type == projectType.multiple) return ret;
			else return WinJS.Promise.wrapError("This project isn't a multiple tile project.");
		});
	}
	/**
	 * 创建新的单磁贴项目。
	 * @static
	 * @returns {SingleTileProject}
	 */
	SingleTileProject.create = function () {
		var id = new Date().getTime();
		var ret = new SingleTileProject(id);
		return ret;
	};
	/**
	 * 创建新的多磁贴项目。
	 * @static
	 * @returns {MultipleTileProject}
	 */
	MultipleTileProject.create = function () {
		var id = new Date().getTime();
		var ret = new MultipleTileProject(id);
		return ret;
	};
	/**
	 * 项目管理器（静态类，不可初始化）。
	 * @static
	 * @class
	 */
	function ProjectManager() { };
	// 返回所有 ID
	/**
	 * 获取所有项目 ID。
	 *
	 * @returns {WinJS.Promise<Array<string>>}
	 */
	ProjectManager.getProjectList = function () {
		return getProjectsStoreFolder().then(function (folder) {
			return folder.getFoldersAsync().then(function (folders) {
				return folders.map(function (f) {
					return f.name;
				});
			});
		});
	};
	/**
	 * 获取项目实例。
	 * @param {string|number} id 项目 ID
	 * @returns {WinJS.Promise<TileProject>}
	 */
	ProjectManager.getProject = function (id) {
		return ProjectManager.getProjectList().then(function (ids) {
			if (ids.indexOf(String(id)) === -1) {
				return WinJS.Promise.wrapError(new Error("Project ID not found: " + id));
				return null;
			}
			return TileProject.open(id);
		});
	};
	/**
	 * 删除指定项目。
	 *
	 * @param {string|number} id 项目 ID
	 * @returns {WinJS.Promise<void>}
	 */
	ProjectManager.removeProject = function (id) {
		return new WinJS.Promise(function (complete, error, progress) {
			getProjectsStoreFolder().then(function (projectsFolder) {
				return projectsFolder.getFolderAsync(id);
			}).then(function (projectFolder) {
				return projectFolder.getItemsAsync().then(function (items) {
					var total = items.size;
					var count = 0;
					var p = WinJS.Promise.as();
					items.forEach(function (item) {
						var name = "";
						var path = "";
						try {
							name = item.name;
							path = item.path;
						} catch (e) { }
						p = p.then(function () {
							return item.deleteAsync(
								Windows.Storage.StorageDeleteOption.permanentDelete
							).then(function () {
								count++;
								progress({
									status: "Deleting items...",
									name: name,
									path: path,
									value: count / total
								});
							}, function () {
								count++;
								progress({
									status: "Deleting items...",
									name: name,
									path: path,
									value: count / total
								});
							});

						});

					});
					return p.then(function () {
						progress({
							status: "Deleting project folder...",
							value: 1
						});
						return projectFolder.deleteAsync(
							Windows.Storage.StorageDeleteOption.permanentDelete
						);
					});
				});
			}).done(complete, error);
		});
	};
	/**
	 * 获取所有项目 ID（按时间倒序排列，最新在前）。
	 *
	 * 由于项目 ID 使用时间戳命名，
	 * 因此可直接按数值倒序排序。
	 *
	 * @returns {WinJS.Promise<Array<string>>}
	 */
	ProjectManager.list = function () {
		return getProjectsStoreFolder()
			.then(function (folder) {
				return folder.getFoldersAsync();
			})
			.then(function (folders) {

				var result = [];

				for (var i = 0; i < folders.size; i++) {
					var name = folders.getAt(i).name;

					// 只接受纯时间戳目录
					if (!isNaN(name)) {
						result.push(name);
					}
				}

				// 按时间戳倒序（最新在前）
				result.sort(function (a, b) {
					return Number(b) - Number(a);
				});

				return result;
			});
	};
	/**
	 * 获取最近创建的项目。
	 *
	 * @returns {WinJS.Promise<TileProject|null>}
	 */
	ProjectManager.latest = function () {
		return ProjectManager.list()
			.then(function (ids) {

				if (!ids || ids.length === 0)
					return null;

				return TileProject.open(ids[0]);
			});
	};
	/**
	 * 获取所有单磁贴项目 ID 列表。
	 *
	 * @returns {WinJS.Promise<Array<string>>}
	 */
	ProjectManager.getSingleProjectList = function () {
		return ProjectManager.list().then(function (ids) {
			var promises = [];
			ids.forEach(function (id) {
				promises.push(
					TileProject.open(id).then(function (project) {
						return project.type === projectType.single ? id : null;
					}, function () {
						return null;
					})
				);
			});
			return WinJS.Promise.join(promises).then(function (results) {
				return results.filter(function (id) {
					return id !== null;
				});
			});
		});
	};
	/**
	 * 获取所有多磁贴项目 ID 列表。
	 *
	 * @returns {WinJS.Promise<Array<string>>}
	 */
	ProjectManager.getMultipleProjectList = function () {
		return ProjectManager.list().then(function (ids) {
			var promises = [];
			ids.forEach(function (id) {
				promises.push(
					TileProject.open(id).then(function (project) {
						return project.type === projectType.multiple ? id : null;
					}, function () {
						return null;
					})
				);
			});
			return WinJS.Promise.join(promises).then(function (results) {
				return results.filter(function (id) {
					return id !== null;
				});
			});
		});
	};
	/**
	 * 获取最近创建的单磁贴项目。
	 *
	 * @returns {WinJS.Promise<TileProject|null>}
	 */
	ProjectManager.getRecentSingleProject = function () {
		return ProjectManager.getSingleProjectList().then(function (ids) {
			if (!ids || ids.length === 0)
				return null;
			return TileProject.open(ids[0]);
		});
	};
	/**
	 * 获取最近创建的多磁贴项目。
	 *
	 * @returns {WinJS.Promise<TileProject|null>}
	 */
	ProjectManager.getRecentMultipleProject = function () {
		return ProjectManager.getMultipleProjectList().then(function (ids) {
			if (!ids || ids.length === 0)
				return null;
			return TileProject.open(ids[0]);
		});
	};
	/**
	 * 获取所有单磁贴项目，按时间倒序排列（最新在前）。
	 *
	 * @returns {WinJS.Promise<Array<TileProject>>}
	 */
	ProjectManager.getSortedSingleProjectList = function () {
		return ProjectManager.getSingleProjectList().then(function (ids) {
			var promises = [];
			ids.forEach(function (id) {
				promises.push(TileProject.open(id));
			});
			return WinJS.Promise.join(promises);
		});
	};
	/**
	 * 获取所有多磁贴项目，按时间倒序排列（最新在前）。
	 *
	 * @returns {WinJS.Promise<Array<TileProject>>}
	 */
	ProjectManager.getSortedMultipleProjectList = function () {
		return ProjectManager.getMultipleProjectList().then(function (ids) {
			var promises = [];
			ids.forEach(function (id) {
				promises.push(TileProject.open(id));
			});
			return WinJS.Promise.join(promises);
		});
	};
	/**
	 * 临时项目对象。
	 *
	 * 用于自动保存
	 *
	 * @class
	 * @constructor
	 * @param {string|number} _id 时间戳 ID
	 */
	function TempProject(_id) {
		var id = String(_id);
		Object.defineProperty(this, "id", {
			get: function () { return id; },
			enumerable: true
		});
		var self = this;
		/**
		 * 临时数据，自定义
		 * @type {object}
		 */
		this.datas = [];
		function getFile() {
			return getTempProjectsStoreFolder().then(function (folder) {
				return openOrCreateFile(id + ".json", folder);
			});
		}
		/**
		 * 打开临时项目文件。
		 * @returns {WinJS.Promise<TempProject>}
		 */
		this.open = function () {
			return getFile()
				.then(function (file) {
					return Windows.Storage.FileIO.readTextAsync(file);
				})
				.then(function (content) {
					if (!content) return self;
					try {
						var json = JSON.parse(content);
						self.datas = json.datas || [];
					} catch (e) {
						self.datas = [];
					}
					return self;
				});
		};
		/**
		 * 保存临时项目。
		 * @returns {WinJS.Promise<void>}
		 */
		this.save = function () {
			var payload = {
				id: id,
				timestamp: Date.now(),
				datas: self.datas
			};

			return getFile()
				.then(function (file) {
					return Windows.Storage.FileIO.writeTextAsync(
						file,
						JSON.stringify(payload)
					);
				});
		};
		/**
		 * 删除临时项目文件。
		 * @returns {WinJS.Promise<void>}
		 */
		this.delete = function () {
			return getTempProjectsStoreFolder()
				.then(function (folder) {
					return folder.getFileAsync(id + ".json");
				})
				.then(function (file) {
					return file.deleteAsync();
				})
				.then(null, function () {
					return WinJS.Promise.as();
				});
		};
	}
	TempProject.init = function (id) { return new TempProject(id); }
	/**
	 * 临时项目管理器（静态类，不可初始化）。
	 * @static
	 * @class
	 */
	function TempProjectManager() { }
	// 生成新的时间戳 id
	/**
	 * 创建新的临时项目
	 *
	 * @returns {WinJS.Promise<TempProject>}
	 */
	TempProjectManager.create = function () {
		var id = Date.now().toString();
		var temp = new TempProject(id);
		return temp.save().then(function () {
			return temp;
		});
	};
	// 打开指定 id
	/**
	 * 打开临时项目。
	 * @static
	 * @param {string|number} id - 项目 ID
	 * @returns {WinJS.Promise<TempProject>}
	 */
	TempProjectManager.open = function (id) {
		var temp = new TempProject(id);
		return temp.open();
	};
	// 判断是否存在
	/**
	 * 判断临时项目是否存在。
	 * @static
	 * @param {string|number} id - 项目 ID
	 * @returns {WinJS.Promise<boolean>}
	 */
	TempProjectManager.exists = function (id) {
		return getTempProjectsStoreFolder()
			.then(function (folder) {
				return folder.getFileAsync(id + ".json");
			})
			.then(function () {
				return true;
			}, function () {
				return false;
			});
	};
	// 删除指定 id
	/**
	 * 删除指定临时项目。
	 * @static
	 * @param {string|number} id - 项目 ID
	 * @returns {WinJS.Promise<void>}
	 */
	TempProjectManager.delete = function (id) {
		return getTempProjectsStoreFolder()
			.then(function (folder) {
				return folder.getFileAsync(id + ".json");
			})
			.then(function (file) {
				return file.deleteAsync();
			})
			.then(null, function () {
				return WinJS.Promise.as();
			});
	};
	// 列出所有临时项目（按时间倒序）
	/**
	 * 列出所有临时项目 ID（按时间戳倒序）。
	 * @static
	 * @returns {WinJS.Promise<Array<string>>}
	 */
	TempProjectManager.list = function () {
		return getTempProjectsStoreFolder()
			.then(function (folder) {
				return folder.getFilesAsync();
			})
			.then(function (files) {

				var result = [];

				for (var i = 0; i < files.size; i++) {
					var file = files.getAt(i);
					var name = file.name;

					if (name.toLowerCase().slice(-5) === ".json") {
						var id = name.replace(".json", "");
						if (!isNaN(id)) {
							result.push(id);
						}
					}
				}
				// 时间戳倒序（最新在前）
				result.sort(function (a, b) {
					return Number(b) - Number(a);
				});
				return result;
			});
	};
	// 清空全部
	/**
	 * 清空所有临时项目。
	 * @static
	 * @returns {WinJS.Promise<void>}
	 */
	TempProjectManager.clearAll = function () {
		return TempProjectManager.list()
			.then(function (ids) {
				var promises = [];

				for (var i = 0; i < ids.length; i++) {
					promises.push(TempProjectManager.delete(ids[i]));
				}

				return WinJS.Promise.join(promises);
			});
	};
	// 清理超过指定时间的临时项目
	// ms = 最大存活时间（毫秒）
	/**
	 * 清理超过指定存活时间的临时项目。
	 * @static
	 * @param {number} ms - 最大存活时间（毫秒）
	 * @returns {WinJS.Promise<void>}
	 */
	TempProjectManager.clearOlderThan = function (ms) {
		var now = Date.now();

		return TempProjectManager.list()
			.then(function (ids) {

				var promises = [];

				for (var i = 0; i < ids.length; i++) {
					var id = Number(ids[i]);

					if (now - id > ms) {
						promises.push(TempProjectManager.delete(ids[i]));
					}
				}

				return WinJS.Promise.join(promises);
			});
	};
	/**
	 * 图像库命名空间。
	 * @namespace Gallery
	 */
	global.Gallery = {
		/** @type {function} TileProject 类 */
		Project: TileProject,
		/** @type {function} ProjectManager 类 */
		ProjectManager: ProjectManager,
		/** @type {Object} 项目类型枚举 */
		ProjectType: projectType,
		/** @type {Object} 磁贴尺寸枚举 */
		TileSize: tileSize,
		/** @type {function} TempProject 类 */
		TempProject: TempProject,
		/** @type {function} TempProjectManager 类 */
		TempProjectManager: TempProjectManager,
		/** @type {function} ImageItem 类 */
		ImageItem: ImageItem,
		/** @type {function} ImageItemSingle 类 */
		ImageItemSingle: ImageItemSingle,
		/** @type {function} ImageManager 类 */
		ImageManager: ImageManager,
		/** @type {function} TileManager 类 */
		TileManager: TileManager,
		/** @type {function} MultipleTileProject 类 */
		MultipleTileProject: MultipleTileProject,
		/** @type {function} SingleTileProject 类 */
		SingleTileProject: SingleTileProject,
		projectStatus: projectStatus
	};
	global.Gallery.Project.MultipleProject = MultipleTileProject;
	global.Gallery.Project.SingleProject = SingleTileProject;
})(this);
/**
 * 磁贴轮询管理模块。
 */
(function (global) {
	"use strict";
	var wrt = Windows;
	var localFolder = wrt.Storage.ApplicationData.current.localFolder;
	const LOCKFILENAME = "tileRecord";
	function openOrCreateFolder(folderName, rootFolder) {
		if (rootFolder === null || typeof rootFolder === "undefined") rootFolder = localFolder;
		return rootFolder.createFolderAsync(
			folderName,
			Windows.Storage.CreationCollisionOption.openIfExists
		);
	}
	function openFolder(folderName, rootFolder) {
		if (rootFolder === null || typeof rootFolder === "undefined") rootFolder = localFolder;
		return rootFolder.getFolderAsync(folderName);
	}
	function openOrCreateFile(fileName, rootFolder) {
		if (rootFolder === null || typeof rootFolder === "undefined") rootFolder = localFolder;
		return rootFolder.createFileAsync(
			fileName,
			Windows.Storage.CreationCollisionOption.openIfExists
		);
	}
	function openFile(fileName, rootFolder) {
		if (rootFolder === null || typeof rootFolder === "undefined") rootFolder = localFolder;
		return rootFolder.getFileAsync(fileName);
	}
	function getFileTextContent(file) {
		return Windows.Storage.FileIO.readTextAsync(file);
	}
	/**
	 * 磁贴轮询变更记录。
	 *
	 * @class
	 * @constructor
	 * @param {number} _index 当前图片索引
	 * @param {Date|string|number} _datetime 更改时间
	 */
	function TileChangeRecord(_index, _datetime) {
		/**
		 * 图片索引
		 * @type {number}
		 */
		this.index = _index;
		/**
		 * 变更日期
		 * @type {Date}
		 */
		this.changeDate = _datetime instanceof Date
			? _datetime
			: new Date(_datetime);
	}
	/**
	 * 磁贴轮询状态管理器。
	 *
	 * 用于记录每个磁贴当前显示的图片索引。
	 * 存储文件：tilerecord.json
	 * @static
	 * @class
	 */
	function TilePollManager() { }
	/**
	 * 获取轮询记录文件。
	 * @private
	 * @returns {WinJS.Promise<StorageFile>}
	 */
	function getPollFile() {
		return openOrCreateFile("tilerecord.json", localFolder);
	}
	function withTileRecordLock(fn) {
		var lockFile;
		return FileLock.lock(LOCKFILENAME)
			.then(function (file) {
				lockFile = file;
				return fn();  // 执行回调函数，回调里可以安全读写
			})
			.then(function (res) {
				return FileLock.unlock(lockFile).then(function () { return res; });
			}, function (err) {
				return FileLock.unlock(lockFile).then(function () { throw err; });
			});
	}
	/**
	 * 读取所有轮询记录。
	 * @static
	 * @returns {Promise<Object<string, TileChangeRecord>>} 磁贴ID -> TileChangeRecord 的映射
	 */
	TilePollManager.read = function () {
		return withTileRecordLock(function () {
			return getPollFile()
				.then(function (file) { return Windows.Storage.FileIO.readTextAsync(file); })
				.then(function (txt) {
					var raw = {};
					try { raw = txt ? JSON.parse(txt) : {}; } catch (e) { raw = {}; }

					var result = {};
					for (var k in raw) {
						if (raw.hasOwnProperty(k)) {
							var r = raw[k];
							result[k] = new TileChangeRecord(r.index, r.changeDate);
						}
					}
					return result;
				}, function () { return {}; });
		});
	};
	/**
	 * 保存所有轮询记录。
	 * @static
	 * @param {Object} dict - 磁贴ID -> TileChangeRecord 的映射
	 * @returns {WinJS.Promise<void>}
	 */
	TilePollManager.save = function (dict) {
		return withTileRecordLock(function () {
			return getPollFile().then(function (file) {
				var serializable = {};
				Object.keys(dict).forEach(function (key) {
					var v = dict[key];
					if (v) {
						serializable[key] = {
							index: v.index,
							changeDate: v.changeDate instanceof Date ? v.changeDate.toISOString() : v.changeDate
						};
					}
				});

				var tmpName = file.name + ".tmp";
				return file.getParentAsync().then(function (parentFolder) {
					var tmpFile = null;
					return parentFolder.createFileAsync(tmpName, Windows.Storage.CreationCollisionOption.replaceExisting)
						.then(function (f) { tmpFile = f; return Windows.Storage.FileIO.writeTextAsync(tmpFile, JSON.stringify(serializable)); })
						.then(function () { return tmpFile.moveAsync(parentFolder, file.name, Windows.Storage.NameCollisionOption.replaceExisting); })
						.then(null, function (err) {
							if (tmpFile) {
								return tmpFile.deleteAsync().then(function () { throw err; }, function () { throw err; });
							}
							throw err;
						});
				});
			});
		});
	};
	/**
	 * 设置磁贴当前显示的图片索引，并记录变更时间。
	 *
	 * @param {string} id 磁贴 ID
	 * @param {number} imageIndex 图片索引
	 * @returns {WinJS.Promise<void>}
	 */
	TilePollManager.set = function (id, imageIndex) {
		return TilePollManager.read().then(function (dict) {

			dict[id] = new TileChangeRecord(
				imageIndex,
				new Date()
			);

			return TilePollManager.save(dict);
		});
	};
	/**
	 * 获取磁贴变更记录。
	 *
	 * @param {string} id 磁贴 ID
	 * @returns {WinJS.Promise<TileChangeRecord|null>}
	 */
	TilePollManager.get = function (id) {
		return TilePollManager.read().then(function (dict) {
			return dict.hasOwnProperty(id)
				? dict[id]
				: null;
		});
	};
	/**
	 * 获取距离上次变更的毫秒数。
	 *
	 * @param {string} id
	 * @returns {WinJS.Promise<number|null>}
	 */
	TilePollManager.getElapsed = function (id) {
		return TilePollManager.get(id).then(function (record) {
			if (!record) return null;
			return Date.now() - record.changeDate.getTime();
		});
	};
	/**
	 * 删除指定磁贴的变更记录。
	 * @static
	 * @param {string} id - 磁贴 ID
	 * @returns {WinJS.Promise<void>}
	 */
	TilePollManager.remove = function (id) {
		return TilePollManager.read().then(function (dict) {
			if (dict.hasOwnProperty(id)) {
				delete dict[id];
				return TilePollManager.save(dict);
			}
		});
	};
	/**
	 * 清空所有磁贴变更记录。
	 * @static
	 * @returns {WinJS.Promise<void>}
	 */
	TilePollManager.clearAll = function () {
		return TilePollManager.save({});
	};
	/**
	 * 清理不在指定项目列表中的磁贴记录。
	 * 传入一个项目ID数组，仅保留那些存在于数组中的磁贴记录，其余删除。
	 *
	 * @static
	 * @param {Array<string>|Array<number>|Array<any>} projectIds - 有效的项目ID列表（可以是字符串或数字）
	 * @returns {WinJS.Promise<void>}
	 */
	TilePollManager.cleanFromProjectList = function (projectIds) {
		// 将项目ID统一转换为字符串以便比较
		var validIds = projectIds.map(function (id) { return String(id); });
		return TilePollManager.read().then(function (dict) {
			var changed = false;
			// 遍历字典键
			for (var key in dict) {
				if (dict.hasOwnProperty(key)) {
					// 如果当前键不在有效列表中，则删除
					if (validIds.indexOf(key) === -1) {
						delete dict[key];
						changed = true;
					}
				}
			}
			if (changed) {
				return TilePollManager.save(dict);
			} else {
				// 如果没有变更，直接返回 resolved promise
				return WinJS.Promise.as();
			}
		});
	};
	global.Gallery.TilePollManager = TilePollManager;
	global.Gallery.TileChangeRecord = TileChangeRecord;
})(this);
/**
 * 处理中项目管理模块。
 * 
 * 用于管理正在处理、编辑或生成中的项目。
 */
(function (global) {
	"use strict";
	if (typeof global.Gallery === "undefined") global.Gallery = {};
	if (typeof WinJS === "undefined" || typeof WinJS.Promise === "undefined") {
		global.WinJS.Promise = Promise;
	}
	var wrt = Windows;
	var localFolder = wrt.Storage.ApplicationData.current.localFolder;
	var ns = global.Gallery;
	function openOrCreateFolder(folderName, rootFolder) {
		if (rootFolder === null || typeof rootFolder === "undefined") rootFolder = localFolder;
		return rootFolder.createFolderAsync(
			folderName,
			Windows.Storage.CreationCollisionOption.openIfExists
		);
	}
	function openFolder(folderName, rootFolder) {
		if (rootFolder === null || typeof rootFolder === "undefined") rootFolder = localFolder;
		return rootFolder.getFolderAsync(folderName);
	}
	function openOrCreateFile(fileName, rootFolder) {
		if (rootFolder === null || typeof rootFolder === "undefined") rootFolder = localFolder;
		return rootFolder.createFileAsync(
			fileName,
			Windows.Storage.CreationCollisionOption.openIfExists
		);
	}
	function openFile(fileName, rootFolder) {
		if (rootFolder === null || typeof rootFolder === "undefined") rootFolder = localFolder;
		return rootFolder.getFileAsync(fileName);
	}
	function getFileTextContent(file) {
		return Windows.Storage.FileIO.readTextAsync(file);
	}
	function getProcessingProjectsStoreFolder() { return openOrCreateFolder("ProcessingProjects"); }
	function getProcessingProjectFolder(id) {
		return getProcessingProjectsStoreFolder().then(function (folder) {
			return openOrCreateFolder(id, folder);
		});
	}
	/**
	 * 处理中项目对象。
	 *
	 * 用于保存编辑或生成中的项目数据和进度信息。
	 * 文件结构：
	 * - datas.json：项目数据
	 * - progress.json：处理进度信息
	 *
	 * @class ProcessingProject
	 * @constructor
	 * @param {string|number} _id - 项目 ID（通常为时间戳）
	 */
	function ProcessingProject(_id) {
		var id = _id;
		Object.defineProperty (this, "id", {
			get: function () { return id; },
			enumerable: true
		});
		/**
		 * 获取项目文件夹
		 * @returns {WinJS.Promise<StorageFolder>}
		 */
		this.getProjectFolder = function () { return getProcessingProjectFolder(id); };
		/**
		 * 获取或创建 datas.json 文件
		 * @returns {WinJS.Promise<StorageFile>}
		 */
		this.getDataFile = function () { return this.getProjectFolder().then(function (folder) { return openOrCreateFile("datas.json", folder); }); };
		/**
		 * 获取或创建 progress.json 文件
		 * @returns {WinJS.Promise<StorageFile>}
		 */
		this.getProgressFile = function () { return this.getProjectFolder().then(function (folder) { return openOrCreateFile("progress.json", folder); }); };
		/**
		 * 读取 datas.json 内容
		 * @returns {WinJS.Promise<Object>} JSON 对象
		 */
		this.readData = function () {
			return this.getDataFile().then(function (file) {
				return getFileTextContent(file);
			}).then(function (content) {
				return JSON.parse(content);
			});
		};
		/**
		 * 写入 datas.json 内容
		 * @param {Object} obj 数据对象
		 * @returns {WinJS.Promise}
		 */
		this.writeData = function (obj) {
			var str = JSON.stringify(obj);
			return this.getDataFile().then(function (file) {
				return Windows.Storage.FileIO.writeTextAsync(file, str);
			});
		};
		/**
		 * 读取 progress.json 内容
		 * @returns {WinJS.Promise<Object>} JSON 对象
		 */
		this.readProgress = function () {
			return this.getProgressFile().then(function (file) {
				return getFileTextContent(file);
			}).then (function (content) {
				try {
					return JSON.parse(content);
				} catch (e) { return {}; }
			});
		};
		/**
		 * 写入 progress.json 内容
		 * @param {Object} obj 进度对象
		 * @returns {WinJS.Promise}
		 */
		this.writeProgress = function (obj) {
			var str = JSON.stringify(obj);
			return this.getProgressFile().then(function (file) {
				return Windows.Storage.FileIO.writeTextAsync(file, str);
			});
		}
		/**
		 * 删除整个项目文件夹
		 * @returns {WinJS.Promise}
		 */
		this.delete = function () {
			return this.getProjectFolder().then(function (folder) {
				return folder.deleteAsync();
			});
		};
	}
	/**
	 * 静态方法：初始化 ProcessingProject
	 * @param {string|number} _id 项目 ID
	 * @returns {ProcessingProject}
	 */
	ProcessingProject.init = function (_id) { return new ProcessingProject(_id); };
	/**
	 * 静态方法：创建 ProcessingProject，使用时间戳作为 ID
	 * @returns {ProcessingProject}
	 */
	ProcessingProject.create = function () { return new ProcessingProject(new Date().getTime()); };
	/**
	 * 静态方法：打开 ProcessingProject
	 * @param {string|number} _id 项目 ID
	 * @returns {ProcessingProject}
	 */
	ProcessingProject.open = function (_id) { return new ProcessingProject(_id); };
	/**
	 * 创建新的 ProcessingProject，使用当前时间戳作为 ID。
	 * @static
	 * @returns {ProcessingProject}
	 */
	function ProcessingProjectManager() { }
	/**
	 * 获取 ProcessingProjects 根文件夹
	 * @returns {WinJS.Promise<StorageFolder>}
	 */
	ProcessingProjectManager.getRootFolder = function () {
		return localFolder.createFolderAsync(
			"ProcessingProjects",
			wrt.Storage.CreationCollisionOption.openIfExists
		);
	};
	/**
	 * 获取所有项目的文件夹名列表
	 * @returns {WinJS.Promise<string[]>}
	 */
	ProcessingProjectManager.getProjectList = function () {
		return this.getRootFolder().then(function (folder) {
			return folder.getFoldersAsync();
		}).then(function (folders) {
			var ids = [];
			for (var i = 0; i < folders.size; i++) {
				ids.push(folders[i].name);
			}
			return ids;
		});
	};
	/**
	 * 获取所有 ProcessingProject 对象（按 ID 时间戳从新到旧排序）
	 * @returns {WinJS.Promise<ProcessingProject[]>}
	 */
	ProcessingProjectManager.list = function () {
		return this.getProjectList().then(function (ids) {
			if (!ids || ids.length === 0) return [];
			// 按时间戳从大到小排序
			ids.sort(function (a, b) {
				return parseInt(b) - parseInt(a);
			});
			return ids.map(function (id) { return ns.ProcessingProject.init(id); });
		});
	};
	/**
	 * 获取最近创建的 ProcessingProject
	 * @returns {WinJS.Promise<ProcessingProject|null>}
	 */
	ProcessingProjectManager.getLatest = function () {
		return this.getProjectList().then(function (ids) {
			if (!ids || ids.length === 0) return null;
			// 假设 ID 是时间戳，可以直接取最大值
			var latestId = ids.reduce(function (prev, curr) {
				return parseInt(curr) > parseInt(prev) ? curr : prev;
			}, ids[0]);
			return ns.ProcessingProject.init(latestId);
		});
	};
	/**
	 * 删除指定 ProcessingProject
	 * @param {string|number} id 项目 ID
	 * @returns {WinJS.Promise}
	 */
	ProcessingProjectManager.remove = function (id) {
		var project = ns.ProcessingProject.init(id);
		return project.delete();
	};
	ns.ProcessingProject = ProcessingProject;
	ns.ProcessingProjectManager = ProcessingProjectManager;
})(this);