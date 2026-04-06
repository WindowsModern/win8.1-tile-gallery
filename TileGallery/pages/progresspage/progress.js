// 有关“页面控制”模板的简介，请参阅以下文档:
// http://go.microsoft.com/fwlink/?LinkId=232511
/// <reference path="//Microsoft.WinJS.2.0/js/base.js" />
/// <reference path="//Microsoft.WinJS.2.0/js/ui.js" />
/// <reference path="/pages/tiletable/tiletable.js" />
/// <reference path="/js/promise.js" />
/// <reference path="/js/project.js" />
/// <reference path="/js/imageutils.js" />
/// <reference path="/js/occupy.js" />
(function () {
	"use strict";
	var wrt = Windows;
	var notifications = wrt.UI.Notifications;
	var startscreen = wrt.UI.StartScreen;
	/**
	 * 格式化字符串，其本身作为格式化用字符串，而可变参数的位置为格式化的相应位置。
	 * @param {...} params 用于格式化的参数
	 * @returns {string} 返回字符串
	 */
	String.prototype.format = function () {
		var args = arguments;
		return this.replace(/\{(\d+)\}/g, function (m, i) {
			return args[parseInt(i)];
		});
	};
	/**
	 * 获取本地化资源
	 * @param {string|number} resId 资源 ID
	 * @returns {string} 返回字符串
	 */
	function sres(resId) { return WinJS.Resources.getString(resId).value; }
	function generateTileId() {
		return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
			var r = Math.random() * 16 | 0, v = c === 'x' ? r : (r & 0x3 | 0x8);
			return v.toString(16);
		});
	}
	function isWindows10() {
		try {
			return Windows.Foundation.Metadata.ApiInformation.isTypePresent("Windows.Foundation.Metadata.ApiInformation");
		} catch (e) { return false; }
	}
	/**
	 * 按每两列为一组顺序展开二维数组
	 * @param {Array<Array<any>>} tileMatrix 二维数组，按行存储
	 * @returns {Array<any>} 按固定顺序排列的一维数组
	 */
	function flattenTileMatrix(tileMatrix) {
		var result = [];
		var nRows = tileMatrix.length;
		if (nRows === 0) return result;
		var nCols = tileMatrix[0].length;
		if (isWindows10()) {
			for (var i = 0; i < nRows; i++) {
				for (var j = 0; j < nCols; j++) {
					result.push(tileMatrix[i][j]);
				}
			}
		} else {
			for (var col = 0; col < nCols; col += 2) {          // 每两列一组
				for (var row = 0; row < nRows; row++) {        // 组内按行遍历
					result.push(tileMatrix[row][col]);
					if (col + 1 < nCols) result.push(tileMatrix[row][col + 1]);
				}
			}
		}
		return result;
	}
	function pinSecondaryTiles(tileMatrix) {
		var pagecontainer = document.querySelector(".progress.page");
		var btnback = pagecontainer.querySelector(".back-button");
		var arr = flattenTileMatrix(tileMatrix);
		return new Promise(function (pc, e, p) {
			var totalCount = 0;
			arr.forEach(function (item) { if (item) totalCount++; });
			var nowCount = 0;
			forEachAsync(arr, function (item, index) {
				/// <param name="item" type="Windows.UI.StartScreen.SecondaryTile" />
				if (item === void 0 || item === null) return Promise.as();
				else return new Promise(function (c) {
					nowCount++;
					var rect = btnback.getBoundingClientRect();
					if (startscreen.SecondaryTile.exists(item.tileId)) {
						try {
							item.updateAsync().done(function () {
								if (c) c();
							}, function () {
								if (c) c();
							});
						} catch (e) {
							if (c) c();
						}
						return;
					}
					item.requestCreateForSelectionAsync({
						x: rect.left,
						y: rect.top,
						width: rect.width,
						height: rect.height
					}, Windows.UI.Popups.Placement.below).done(function (isSucceeded) {
						if (c) c();
						if (p) p({ curr: nowCount, total: totalCount, ispin: isSucceeded });
						//item.updateAsync().done(function () { }, function () { });
					}, function (ex) {
						if (c) c();
						if (p) p({ curr: nowCount, total: totalCount, ispin: false, ex: ex });
					});
				}).then(function () { return Promise.delay(500); });
			}).done(pc, e);
		});
	}
	function RingBox(el) {
		var ring = el.querySelector("progress");
		var text = el.querySelector(".statustext");
		Object.defineProperty(this, "isshowring", {
			get: function () { return ring.style.display !== "none"; },
			enumerable: true
		});
		Object.defineProperty(this, "showring", {
			get: function () { return ring.style.display !== "none"; },
			set: function (value) { ring.style.display = value ? "" : "none"; },
			enumerable: true
		});
		Object.defineProperty(this, "status", {
			get: function () { return text.textContent; },
			set: function (value) { text.textContent = value; },
			enumerable: true
		});
		Object.defineProperty(this, "element", {
			get: function () { return el },
			enumerable: true
		});
		el.ringBox = this;
	}
	RingBox.init = function (el) { return new RingBox(el); };
	function ProgressBox(el) {
		var bottomprogress = el.querySelector(".bottompart progress");
		var keyNodePair = {
			"left": el.querySelector(".leftpart span"),
			"center": el.querySelector(".centerpart span"),
			"right": el.querySelector(".rightpart span")
		};
		var keys = Object.keys(keyNodePair);
		var self = this;
		keys.forEach(function (key) {
			(function (key, node) {
				Object.defineProperty(self, key + "Text", {
					get: function () { return node.textContent; },
					set: function (value) { node.textContent = value; },
					enumerable: true
				});
			})(key, keyNodePair[key]);
		});
		this.rightTextIsPercent = true; // 启用此项后右侧文本自动更新为百分比（去掉小数位）
		function changeRightTextPercent() {
			if ((bottomprogress.value || 0) == 0) self.rightText = "0%";
			else if ((bottomprogress.max || 0) == 0) self.rightText = "0%";
			else self.rightText = parseInt(bottomprogress.value / bottomprogress.max * 100) + "%";
		}
		Object.defineProperty(this, "progressElement", {
			get: function () { return bottomprogress; }
		});
		Object.defineProperty(this, "value", {
			get: function () { return bottomprogress.value; },
			set: function (value) { bottomprogress.value = value; if (this.rightTextIsPercent) changeRightTextPercent(); },
			enumerable: true
		});
		Object.defineProperty(this, "max", {
			get: function () { return bottomprogress.max; },
			set: function (value) { bottomprogress.max = value; if (this.rightTextIsPercent) changeRightTextPercent(); },
			enumerable: true
		});
		Object.defineProperty(this, "percent", {
			get: function () { return self.value / self.max; },
			set: function (value) { self.value = self.max * value; if (this.rightTextIsPercent) changeRightTextPercent(); },
			enumerable: true
		});
		this.removeValue = function () {
			bottomprogress.removeAttribute("value");
		};
		Object.defineProperty(this, "element", {
			get: function () { return el },
			enumerable: true
		});
		el.progressBox = this;
	}
	ProgressBox.init = function (el) { return new ProgressBox(el); };
	/**
	 * 创建数组
	 * @param {number} nLength - 数组长度
	 * @param {any|function(number):any} dflt - 默认值或生成函数
	 * @returns {Array} 新数组
	 */
	function createArray(nLength, dflt) {
		var arr = new Array(nLength);
		for (var i = 0; i < nLength; i++) {
			arr[i] = (typeof dflt === "function") ? dflt(i) : dflt;
		}
		return arr;
	}
	/**
	 * 调整数组大小，保留原始数据。
	 * @param {Array} arr - 原始数组
	 * @param {number} newLength - 新长度
	 * @param {any|function(number):any} defaultValue - 默认值或生成函数
	 * @returns {Array} 调整后的新数组
	 */
	function resizeArray(arr, newLength, defaultValue) {
		var copy;

		try {
			copy = Array.isArray(arr) ? arr.slice(0) : [];
		} catch (e) {
			copy = [];
		}

		if (copy.length > newLength) {
			copy = copy.slice(0, newLength);
		}
		else if (copy.length < newLength) {
			for (var i = copy.length; i < newLength; i++) {

				if (typeof defaultValue === "function") {
					copy.push(defaultValue(i)); // 每次调用生成新对象
				} else {
					copy.push(defaultValue);
				}

			}
		}

		return copy;
	}
	function buildMatrix(row, column, fill) {
		var result = new Array(row);
		for (var i = 0; i < row; i++) {
			result[i] = new Array(column);
			for (var j = 0; j < column; j++) {
				result[i][j] = (typeof fill === "function")
					? fill(i, j)
					: fill;
			}
		}
		return result;
	}
	/**
	 * 串行异步遍历数组。每次等待上一个 Promise 完成后才执行下一项。
	 *
	 * @param {Array} aItems
	 *        要遍历的数组
	 *
	 * @param {Function} pfIterator
	 *        迭代函数：function (vItem, nIndex) → Promise
	 *
	 * @param {Number} [nStartIndex=0]
	 *        起始索引（可选）
	 *
	 * @returns {Promise}
	 *          所有项处理完成后的 Promise
	 */
	function forEachAsync(aItems, pfIterator, nStartIndex) {
		nStartIndex = typeof nStartIndex === "number" ? nStartIndex : 0;
		if (!aItems || nStartIndex >= aItems.length) {
			return Promise.as();
		}
		var pChain = Promise.as();
		for (var i = nStartIndex; i < aItems.length; i++) {
			(function (nIndex) {
				pChain = pChain.then(function () {
					return pfIterator(aItems[nIndex], nIndex);
				});

			})(i);
		}
		return pChain;
	}
	/**
	 * 串行异步遍历二维数组（按行，从左到右）。
	 *
	 * @param {Array<Array<any>>} aMatrix
	 *        二维数组
	 *
	 * @param {(vItem:any, nRow:number, nCol:number) => Promise<any>} pfIterator
	 *        串行迭代函数，必须返回 Promise。
	 *
	 * @param {Number} [nStartX=0]
	 *        起始列（可选）
	 *
	 * @param {Number} [nStartY=0]
	 *        起始行（可选）
	 *
	 * @returns {Promise}
	 *          所有项处理完成后的 Promise
	 */
	function forEachMatrixAsync(aMatrix, pfIterator, nStartX, nStartY) {
		nStartX = typeof nStartX === "number" ? nStartX : 0;
		nStartY = typeof nStartY === "number" ? nStartY : 0;
		if (!aMatrix || nStartY >= aMatrix.length) {
			return Promise.as();
		}
		var pChain = Promise.as();
		for (var i = nStartY; i < aMatrix.length; i++) {
			var nColStart = (i === nStartY) ? nStartX : 0;
			if (!aMatrix[i] || nColStart >= aMatrix[i].length) {
				continue;
			}
			for (var j = nColStart; j < aMatrix[i].length; j++) {
				(function (nRow, nCol) {
					pChain = pChain.then(function () {
						return pfIterator(aMatrix[nRow][nCol], nRow, nCol);
					});
				})(i, j);
			}
		}
		return pChain;
	}
	/**
	 * 串行异步遍历数组。每次等待上一个 Promise 完成后才执行下一项。
	 *
	 * @param {Array} aItems
	 * @param {Function} pfIterator function (vItem, nIndex) → Promise
	 * @param {Number} [nStartIndex=0]
	 *		起始索引
	 *		支持负数：
	 *		-1 表示从最后一个元素开始
	 *		-2 表示倒数第二个
	 *
	 * @returns {Promise}
	 */
	function forEachAsyncReverse(aItems, pfIterator, nStartIndex) {
		if (!aItems || !aItems.length) return Promise.as();
		if (typeof nStartIndex !== "number") nStartIndex = -1;
		if (nStartIndex < 0) nStartIndex = aItems.length + nStartIndex;
		if (nStartIndex >= aItems.length) nStartIndex = aItems.length - 1;
		if (nStartIndex < 0 || nStartIndex >= aItems.length) return Promise.as();
		var pChain = Promise.as();
		for (var i = nStartIndex; i >= 0; i--) {
			(function (nIndex) {
				pChain = pChain.then(function () {
					return Promise.as(pfIterator(aItems[nIndex], nIndex)).then(null, Promise.wrap);
				});
			})(i);
		}
		return pChain;
	}
	const TILEWIDTH = {
		SMALL: {
			D80: 56,
			D100: 70,
			D140: 98,
			D180: 126,
			get MAX() { return this.D180; },
			get MIN() { return this.D80; },
		},
		MEDIUM: {
			D80: 120,
			D100: 150,
			D140: 210,
			D180: 270,
			get MAX() { return this.D180; },
			get MIN() { return this.D80; },
		},
		LARGE: {
			D80: 248,
			D100: 310,
			D140: 434,
			D180: 558,
			get MAX() { return this.D180; },
			get MIN() { return this.D80; },
		},
		GAP: {
			D80: 8,
			D100: 10,
			D140: 14,
			D180: 18,
			get MAX() { return this.D180 },
			get MIN() { return this.D80 },
		}
	};
	const TILESZ = {
		SMALL: { width: TILEWIDTH.SMALL, height: TILEWIDTH.SMALL },
		MEDIUM: { width: TILEWIDTH.MEDIUM, height: TILEWIDTH.MEDIUM },
		WIDE: { width: TILEWIDTH.LARGE, height: TILEWIDTH.MEDIUM },
		LARGE: { width: TILEWIDTH.LARGE, height: TILEWIDTH.LARGE }
	};
	const MAX_IMAGE_FORTILE = { width: 1024, height: 1024 };
	const MAX_MIN_RATIO = TILEWIDTH.MEDIUM.D180 / TILEWIDTH.MEDIUM.D80;
	/**
	 * 对图像进行多尺寸磁贴处理，并返回每个 tile 的文件信息。
	 *
	 * @param {string} path 图像文件完整路径
	 * @param {number} scale 缩放比例，如果原图过大，会自动缩放
	 * @param {Object} offset 偏移量对象 {x, y}，用于 tile 坐标修正
	 * @param {Array<Array<Gallery.TileSize>>} tileSizeMatrix 二维数组，表示每个位置需要生成的 tile 类型
	 * @param {Windows.Storage.StorageFolder} storeFolder PNG 文件保存目录
	 * @param {function(number, number, Gallery.TileSize, string, string, number, number)} callback 回调函数
	 *        参数依次为：
	 *        x - tile 在 matrix 列索引
	 *        y - tile 在 matrix 行索引
	 *        tileSize - tile 类型 (large/wide/medium)
	 *        name - 保存的文件名
	 *        url - 保存后的文件 URL
	 *        current - 当前已生成 tile 数量
	 *        total - 总 tile 数量
	 * @param {number} [startX=0] tileMatrix 遍历起始列索引
	 * @param {number} [startY=0] tileMatrix 遍历起始行索引
	 * @returns {WinJS.Promise<Array>} 返回 Promise 对象，resolve 后返回一个二维数组 retDatas
	 *          retDatas[y][x][tileSize] = { name: 文件名, url: 文件 URL }
	 *
	 * @remarks
	 * 1. 会根据 scale 自动调整图像尺寸，如果原图过大，会生成新的 SoftwareBitmap 并关闭原图 SoftwareBitmap。
	 * 2. 每个 tile 调用内部 processAndSaveImage：
	 *    - crop 出新的 SoftwareBitmap（不会修改原图）
	 *    - 生成 SHA-256 哈希作为文件名
	 *    - 保存为 PNG（保持 alpha 通道）
	 *    - 保存完成后手动关闭裁剪 SoftwareBitmap，避免内存泄露
	 * 3. large tile 会同时生成 wide 和 medium tile 资源，wide tile 会生成 medium tile 资源，
	 *    因为用户可以缩小磁贴尺寸，但不能放大。
	 * 4. tile 遍历为串行执行，保证 nowImageCount 顺序递增。
	 * 5. 出现错误时 Promise 会 reject，可通过 catch 或 wrapError 处理。
	 * 6. retDatas 二维数组用于存储每个 tile 的结果，可根据实际需求使用。
	 */
	function processImageMultiple(path, scale, offset, tileSizeMatrix, storeFolder, callback, startX, startY) {
		// callback = function (x, y, size, name, url, current, total) { }; // 回调原型
		if (typeof startX === "undefined") startX = 0;
		if (typeof startY === "undefined") startY = 0;
		var imginst = null;
		var tileAreaOffset = new Position(-offset.x, -offset.y);
		var row = tileSizeMatrix.length;
		var column = (tileSizeMatrix && tileSizeMatrix[0])
			? tileSizeMatrix[0].length
			: 0;
		var retDatas = buildMatrix(row, column, function () {
			return new Object();
		});
		return ImageUtils.readFromPath(path).then(function (image) {
			imginst = image;
			var tilewidth = TILEWIDTH.MEDIUM.D80 / scale;
			if (tilewidth > TILEWIDTH.MEDIUM.D180) {
				var dispWidth = image.width * scale;
				var dispHeight = image.height * scale;
				var newWidth = dispWidth * MAX_MIN_RATIO;
				var newHeight = dispHeight * MAX_MIN_RATIO;
				var newScale = (dispWidth / newWidth + dispHeight / newHeight) * 0.5;
				scale = newScale;
				return ImageUtils.scale(image, newWidth, newHeight).then(function (newimg) {
					imginst.close();
					imginst = newimg;
					//return ImageUtils.saveAs(newimg, storeFolder, "test.png", ImageUtils.encoder.png).then(function () { return Promise.as(imginst) });
					return newimg;
				});
			} else return Promise.as(image);
		}).then(function (image) {
			tileAreaOffset.x = tileAreaOffset.x / scale;
			tileAreaOffset.y = tileAreaOffset.y / scale;
			var TILE_SIZE = {
				MEDIUM: TILEWIDTH.MEDIUM.D80 / scale,
				LARGE: TILEWIDTH.LARGE.D80 / scale,
				GAP: TILEWIDTH.GAP.D80 / scale
			};
			var totalImageCount = 0;
			var nowImageCount = 0;
			for (var i = 0; i < tileSizeMatrix.length; i++) {
				var col = tileSizeMatrix[i];
				for (var j = 0; j < col.length; j++) {
					switch (col[j]) {
						case Gallery.TileSize.large: totalImageCount++;
						case Gallery.TileSize.wide: totalImageCount++;
						case Gallery.TileSize.medium: totalImageCount++;
					}
				}
			}
			var rows = tileSizeMatrix.length;
			var cols = rows > 0 ? tileSizeMatrix[0].length : 0;
			var processed = 0;
			for (var r = 0; r < startY; r++) {
				for (var c = 0; c < cols; c++) {
					processed += getTileImageCount(tileSizeMatrix[r][c]);
				}
			}
			for (var c = 0; c < startX; c++) {
				processed += getTileImageCount(tileSizeMatrix[startY][c]);
			}
			function getTileImageCount(type) {
				switch (type) {
					case Gallery.TileSize.large: return 3;
					case Gallery.TileSize.wide: return 2;
					case Gallery.TileSize.medium: return 1;
					default: return 0;
				}
			}
			var nowImageCount = processed;
			return forEachMatrixAsync(tileSizeMatrix, function (item, y, x) {
				var retPromise = Promise.as();
				/** @type {Position} */var startPos = null;
				/** @type {Size} */var tileSize = null;
				/**
				 * 裁剪图像、生成哈希、保存为 PNG，并返回文件信息。
				 *
				 * @param {Object} pos 裁剪起点坐标对象
				 * @param {number} pos.x X 坐标
				 * @param {number} pos.y Y 坐标
				 * @param {Object} size 裁剪尺寸对象
				 * @param {number} size.width 裁剪宽度
				 * @param {number} size.height 裁剪高度
				 * @returns {WinJS.Promise<Object>} 返回 Promise 对象
				 * @property {string} name 保存的文件名（以哈希命名）
				 * @property {string} url 保存后的文件 URL，可直接用于磁贴显示
				 *
				 * @remarks
				 * 1. 会创建新的 SoftwareBitmap（crop），并在保存完成后手动关闭。
				 * 2. 使用 PNG 编码保存，保持原图 alpha 通道。
				 * 3. 出现错误时，Promise 会 reject，可通过 catch 或 wrapError 处理。
				 */
				function processAndSaveImage(pos, size) {
					/** @type {ImageContext} */var subimg = null;
					/**@type {string} */var name = "";
					pos.x = parseInt(pos.x); pos.y = parseInt(pos.y);
					size.width = parseInt(size.width); size.height = parseInt(size.height);
					return ImageUtils.crop(image, pos.x, pos.y, size.width, size.height).then(function (cellimg) {
						subimg = cellimg;
						return ImageUtils.computeHash(cellimg);
					}).then(function (hash) {
						var filename = hash + "_{0}x{1}.png"
							.replace("{0}", size.width)
							.replace("{1}", size.height)
						;
						name = filename;
						return ImageUtils.saveAsForTile(subimg, storeFolder, filename, ImageUtils.encoder.png);
					}).then(function (url) {
						try { subimg.close(); } catch (e) { }
						return {
							name: name,
							url: url
						};
					});
				}
				startPos = new Position(
								(TILE_SIZE.MEDIUM + TILE_SIZE.GAP) * x + tileAreaOffset.x,
								(TILE_SIZE.MEDIUM + TILE_SIZE.GAP) * y + tileAreaOffset.y
							);
				switch (item) {
					case Gallery.TileSize.large: {
						retPromise = retPromise.then(function () {
							return processAndSaveImage(startPos, new Size(TILE_SIZE.LARGE, TILE_SIZE.LARGE));
						}).then(function (fileName) {
							retDatas[y][x][Gallery.TileSize.large] = fileName;
							if (callback) return callback(x, y, Gallery.TileSize.large, fileName.name, fileName.url, ++nowImageCount, totalImageCount);
						});
					}
					case Gallery.TileSize.wide: {
						retPromise = retPromise.then(function () {
							return processAndSaveImage(startPos, new Size(TILE_SIZE.LARGE, TILE_SIZE.MEDIUM));
						}).then(function (fileName) {
							retDatas[y][x][Gallery.TileSize.wide] = fileName;
							if (callback) return callback(x, y, Gallery.TileSize.wide, fileName.name, fileName.url, ++nowImageCount, totalImageCount);
						});
					}
					case Gallery.TileSize.medium: {
						retPromise = retPromise.then(function () {
							return processAndSaveImage(startPos, new Size(TILE_SIZE.MEDIUM, TILE_SIZE.MEDIUM));
						}).then(function (fileName) {
							retDatas[y][x][Gallery.TileSize.medium] = fileName;
							if (callback) return callback(x, y, Gallery.TileSize.medium, fileName.name, fileName.url, ++nowImageCount, totalImageCount);
						});
					}
				}
				//return retPromise.then(function () { return WinJS.Promise.delay(1000); });
				return retPromise.then(function () { return Promise.delay(50); });
			}, startX, startY);
		}).then(function () {
			try { imginst.close(); } catch (e) { }
			return Promise.delay(50);
		}).then(function () {
			return retDatas;
		});
	}
	/**
	 * 根据当前 callback 信息和 tileSizeMatrix，推算下一个需要处理的 tile 坐标。
	 *
	 * @param {Array<Array<Gallery.TileSize>>} tileSizeMatrix 当前图像的 tile 类型矩阵
	 * @param {number} currentX 当前 callback 的 x 索引
	 * @param {number} currentY 当前 callback 的 y 索引
	 * @param {Gallery.TileSize} currentSize 当前 callback 的 tile 类型 (large/wide/medium)
	 * @returns {{x: number, y: number, nextSize: Gallery.TileSize}} 返回下一个 tile 的坐标和要处理的 tile 类型
	 *          如果所有 tile 都处理完成，返回 {x:0, y:0, nextSize:null}
	 */
	function getNextTileMultiple(tileSizeMatrix, currentX, currentY, currentSize) {
		const sizeOrder = [Gallery.TileSize.large, Gallery.TileSize.wide, Gallery.TileSize.medium];

		// 找当前 tile 在 sizeOrder 中的位置
		let idx = sizeOrder.indexOf(currentSize);

		// 如果还有下一个 smaller size，要先处理它
		if (idx < sizeOrder.length - 1) {
			const nextSize = sizeOrder[idx + 1];

			// 检查当前 tile 是否需要生成 nextSize
			const tileAtPos = tileSizeMatrix[currentY][currentX];
			if (tileAtPos === Gallery.TileSize.large && (nextSize === Gallery.TileSize.wide || nextSize === Gallery.TileSize.medium)) {
				return { x: currentX, y: currentY, nextSize: nextSize };
			}
			if (tileAtPos === Gallery.TileSize.wide && nextSize === Gallery.TileSize.medium) {
				return { x: currentX, y: currentY, nextSize: nextSize };
			}
		}

		// 否则移动到下一个 tile
		let x = currentX;
		let y = currentY;
		while (true) {
			x++;
			if (y >= tileSizeMatrix.length) break;
			if (x >= tileSizeMatrix[y].length) {
				x = 0;
				y++;
				if (y >= tileSizeMatrix.length) break;
			}

			const nextTile = tileSizeMatrix[y][x];
			if (!nextTile) continue;

			// 返回该 tile 的第一个要处理的类型
			return { x: x, y: y, nextSize: nextTile };
		}

		// 已经处理完所有 tile，返回 (0,0) 代表下一张图片
		return { x: 0, y: 0, nextSize: null };
	}
	/**
	 * 计算两个数组之间的最小修改差异。
	 *
	 * @param {Array} arrNew 新数组
	 * @param {Array} arrOld 旧数组
	 * @param {function(any,any):boolean} pfCompare 比较函数
	 *
	 * @returns {Object}
	 * {
	 *   remove: [{index,item}],
	 *   move:   [{from,to,item}],
	 *   insert: [{index,item}]
	 * }
	 */
	function diffArray(arrNew, arrOld, pfCompare) {
		var n = arrOld.length;
		var m = arrNew.length;
		var dp = [];
		for (var i = 0; i <= n; i++) {
			dp[i] = [];
			for (var j = 0; j <= m; j++) {
				dp[i][j] = 0;
			}
		}
		for (var i = 1; i <= n; i++) {
			for (var j = 1; j <= m; j++) {
				if (pfCompare(arrOld[i - 1], arrNew[j - 1])) {
					dp[i][j] = dp[i - 1][j - 1] + 1;
				} else {
					dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
				}
			}
		}
		var remove = [];
		var insert = [];
		var i = n;
		var j = m;
		while (i > 0 || j > 0) {
			if (i > 0 && j > 0 && pfCompare(arrOld[i - 1], arrNew[j - 1])) {
				i--;
				j--;
			} else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
				insert.push({
					index: i,
					item: arrNew[j - 1]
				});
				j--;
			} else if (i > 0) {
				remove.push({
					index: i - 1,
					item: arrOld[i - 1]
				});
				i--;
			}
		}
		insert.reverse();
		remove.sort(function (a, b) {
			return b.index - a.index;
		});
		var move = [];
		var working = arrOld.slice();
		for (var r = 0; r < remove.length; r++) {
			working.splice(remove[r].index, 1);
		}
		var k = 0;
		while (k < arrNew.length) {
			if (k >= working.length) {
				insert.push({
					index: k,
					item: arrNew[k]
				});
				working.splice(k, 0, arrNew[k]);
				k++;
				continue;
			}
			if (pfCompare(working[k], arrNew[k])) {
				k++;
				continue;
			}
			var found = -1;
			for (var s = k + 1; s < working.length; s++) {
				if (pfCompare(working[s], arrNew[k])) {
					found = s;
					break;
				}
			}
			if (found !== -1) {
				move.push({
					from: found,
					to: k,
					item: working[found]
				});
				var item = working.splice(found, 1)[0];
				working.splice(k, 0, item);
				k++;
			} else {
				insert.push({
					index: k,
					item: arrNew[k]
				});
				working.splice(k, 0, arrNew[k]);
				k++;
			}
		}
		return {
			remove: remove,
			move: move,
			insert: insert
		};
	}
	function processImageSingle(path, dictScaleOffset, storeFolder, callback, startIndex) {
		const tileSizeList = [Gallery.TileSize.medium, Gallery.TileSize.wide, Gallery.TileSize.large];
		const tilePixelSize = {
			medium: { w: TILEWIDTH.MEDIUM.D80, h: TILEWIDTH.MEDIUM.D80 },
			wide: { w: TILEWIDTH.LARGE.D80, h: TILEWIDTH.MEDIUM.D80 },
			large: { w: TILEWIDTH.LARGE.D80, h: TILEWIDTH.LARGE.D80 }
		};
		var imginst = null;
		var retDatas = {};
		function processAndSaveImage(image, pos, size) {
			/**@type {ImageContext}*/var subimg = null;
			/**@type {string}*/var name = "";

			pos.x = parseInt(pos.x);
			pos.y = parseInt(pos.y);
			size.width = parseInt(size.width);
			size.height = parseInt(size.height);

			var tempImg = null;

			var MAX_SAFE = TILEWIDTH.LARGE.D180;

			function ensureSafeImage(img) {
				if (size.width <= MAX_SAFE && size.height <= MAX_SAFE) {
					return Promise.as(img);
				}

				var ratio = Math.max(size.width / MAX_SAFE, size.height / MAX_SAFE);

				var newW = img.width / ratio;
				var newH = img.height / ratio;

				return ImageUtils.scale(img, newW, newH).then(function (scaled) {

					pos.x = pos.x / ratio;
					pos.y = pos.y / ratio;
					size.width = size.width / ratio;
					size.height = size.height / ratio;
					tempImg = scaled;
					return scaled;
				});
			}

			return ensureSafeImage(image).then(function (safeImg) {

				return ImageUtils.crop(safeImg, pos.x, pos.y, size.width, size.height);

			}).then(function (cellimg) {

				subimg = cellimg;
				return ImageUtils.computeHash(cellimg);

			}).then(function (hash) {

				var filename = hash + "_{0}x{1}.png"
					.replace("{0}", size.width)
					.replace("{1}", size.height);

				name = filename;

				return ImageUtils.saveAsForTile(subimg, storeFolder, filename, ImageUtils.encoder.png);

			}).then(function (url) {

				try { subimg.close(); } catch (e) { }

				return { name: name, url: url };

			}).then(function (retdata) {

				return Promise.delay(50).then(function () { return retdata; });

			}).then(function (ret) {
				try { if (tempImg) tempImg.close(); } catch (e) { }
				return ret;
			}, function (err) {
				try { if (tempImg) tempImg.close(); } catch (e) { }
				Promise.wrapError(err);
			});
		}
		function safeCallback(cb) {
			if (!cb) return WinJS.Promise.as();
			try {
				return WinJS.Promise.as(cb.apply(null, [].slice.call(arguments, 1))).then(null, function () { });
			} catch (e) {
				return WinJS.Promise.as();
			}
		}
		return ImageUtils.readFromPath(path).then(function (image) {
			imginst = image;
			return forEachAsync(tileSizeList, function (key, keyindex) {
				var so = dictScaleOffset[key];
				if (!so || typeof so.scale === "undefined") return Promise.as();
				var scale = parseFloat(so.scale);
				var offset = so.offset || { x: 0, y: 0 };
				var tile = tilePixelSize[key];
				var startPos = new Position(-offset.x / scale, -offset.y / scale);
				var cropSize = new Size(tile.w / scale, tile.h / scale);
				return processAndSaveImage(image, startPos, cropSize).then(function (fileName) {
					retDatas[key] = fileName;
					if (callback) return safeCallback(callback, key, keyindex, fileName.name, fileName.url);
				});
			}, startIndex || 0);
		}).then(function () {
			try { imginst.close(); } catch (e) { }
			return Promise.delay(50).then(function () { return retDatas; });
		});
	}
	WinJS.UI.Pages.define("/pages/progresspage/progress.html", {
		// 每当用户导航至该页面时都要调用此函数。它
		// 使用应用程序的数据填充页面元素。
		ready: function (element, options) {
			// TODO: 在此处初始化页面。
			var res = WinJS.Resources;
			var tileback = document.getElementById("displayimages");
			var tiletable = null;
			var pagecontainer = document.querySelector(".progress.page");
			var statusbox = RingBox.init(document.querySelector("#toppart .ringbox"));
			var detailmsg = document.getElementById("detailmsg");
			var totalpr = ProgressBox.init(document.getElementById("total-progress"));
			var currpr = ProgressBox.init(document.getElementById("current-progress"));
			var btnstart = document.getElementById("btn-continue");
			var btnpause = document.getElementById("btn-pause");
			var btncancel = document.getElementById("btn-cancel");
			var btnback = pagecontainer.querySelector(".back-button");
			var btnhome = document.getElementById("btn-backhome");
			var setnametemplate = document.getElementById("progress-setprojectinfo");
			var pagetitle = pagecontainer.querySelector(".titlearea .pagetitle");
			var renewPromise = Promise.as();
			function getSetNamePanel() {
				var cloned = setnametemplate.cloneNode(true);
				return cloned;
			}
			/// <var name="procProj" type="Gallery.ProcessingProject" />
			var procProj = null;
			/// <var name="tileProj" type="Gallery.Project" />
			var tileProj = null;
			var action = "new";
			var processData = null;
			var processProgress = {
				currentIndex: -1,
				currentTile: new Position(0, 0),
				processed: []
			};
			try {
				procProj = Gallery.ProcessingProject.open(options.id);
			} catch (e) {
				return;
			}
			btnhome.disabled = true;
			btnhome.onclick = function () {
				WinJS.Navigation.navigate("/pages/home/home.html");
			}
			ExecutionLock.Foreground.acquire(5000).then(function () {
				renewPromise = Promise.interval(function () {
					return ExecutionLock.Foreground.renew(5000);
				}, 3000);
				return Promise.join([
					new Promise(function (c) {
						tileback.onload = function () {
							tiletable = tileback.contentWindow.tileTableComponent;
							var d_resizeEvent = DomEvent.Utils.debounce(function () {
								var rect = pagecontainer.getBoundingClientRect();
								var forewidth = tiletable.getForeWidth();
								var paddingWidth = 120;
								if (forewidth < rect.width - paddingWidth * 2) {
									tileback.style.right = "{0}px".replace("{0}", paddingWidth);
									tileback.style.left = "";
									tileback.style.transform = "";
								} else {
									tileback.style.right = "auto";
									tileback.style.left = "50%";
									tileback.style.transform = "translate(-50%, -50%)";
								}
							}, 200);
							DomEvent.Monitor.observe(pagecontainer, DomEvent.Types.resize, d_resizeEvent);
							d_resizeEvent();
							tiletable.changeBackgroundColor("#3CB371");
							if (c) c();
							//tiletable.changeBackgroundColor("#0078d7"); // 测试用
						};
						tileback.src = "/pages/tiletable/tiletable.html";
					}),
					res.processAll().then (null, Promise.wrap),
					procProj.readData().then(function (data) {
						action = data.action;
						processData = data;
						return Gallery.Project.open(data.id);
					}).then(function (proj) {
						tileProj = proj;
					}),
					procProj.readProgress().then(function (prog) {
						processProgress = prog || processProgress;
					})
				]);
			}).then(function () {
				btnback.style.visibility = "hidden";
				switch (tileProj.type) {
					case Gallery.ProjectType.single: {
						tiletable.setSize(2, 4);
						tiletable.setTilesSize([["medium"], ["wide"], ["large"]]);
						tileback.style.width = tiletable.getForeWidth() + "px";
						tileback.style.height = tiletable.getForeHeight() + "px";
						switch (action) {
							case "new": return (function () {
								/// <var name="tileProj" type="Gallery.Project.SingleProject" />
								/// <var name="imgmgr" type="Gallery.ImageManager" />
								var imgmgr = tileProj.getImageManager();
								/// <var name="imgFolder" type="Windows.Storage.StorageFolder" />
								var imgFolder = null;
								return imgmgr.dataFolder().then(function (folder) {
									imgFolder = folder;
									processProgress.processed = processProgress.processed || {};
									totalpr.max = processData.imageList.length;
									currpr.max = 3;
									return forEachAsync(processData.imageList, function (item, index) {
										detailmsg.textContent = sres("Progress.Message.ProcessingImage").format(item.path);
										totalpr.centerText = sres("Progress.Progress.Total.ProcessingImage").replace("{0}", index + 1).replace("{1}", processData.imageList.length);
										currpr.centerText = sres("Progress.Progress.Current.ProcessingImage.Single").replace("{0}", processProgress.currentTile + 1);
										currpr.value = processProgress.currentTile;
										totalpr.value = processProgress.currentIndex;
										return processImageSingle(item.path, item.tiles, imgFolder, function (
											tsz, i, fname, furl
										) {
											processProgress.processed = processProgress.processed || {};
											processProgress.processed[tsz] = {
												name: fname,
												url: furl
											};
											switch (tsz) {
												case Gallery.TileSize.large:
													processProgress.currentTile = 0; break;
												case Gallery.TileSize.wide:
													processProgress.currentTile = 2; break;
												case Gallery.TileSize.medium:
													processProgress.currentTile = 1; break;
											}
											switch (tsz) {
												case Gallery.TileSize.large:
													tiletable.setTileImage(0, 2, furl);
													break;
												case Gallery.TileSize.wide:
													tiletable.setTileImage(0, 1, furl);
													break;
												case Gallery.TileSize.medium:
													tiletable.setTileImage(0, 0, furl);
													break;
											}
											try {
												currpr.centerText = sres("Progress.Progress.Current.ProcessingImage.Single.WithProgress").format(
														i + 1, processProgress.currentTile + 1
													);
												currpr.value = i + 1;
												totalpr.value = index + ((i + 1) / 3);
											} catch (e) { }
											return procProj.writeProgress(processProgress);
										}, processProgress.currentTile).then(function () {
											processProgress.currentIndex = index + 1;
											totalpr.value = index + 1;
											imgmgr.push(
												(function () {
													var imgnewitem = new Gallery.ImageItemSingle();
													imgnewitem.path = item.path;
													var keys = Object.keys(imgnewitem.tiles);
													keys.forEach(function (k) {
														imgnewitem.tiles[k].offset = item.tiles[k].offset;
														imgnewitem.tiles[k].scale = item.tiles[k].scale;
														imgnewitem.tiles[k].name = processProgress.processed[k].name;
														imgnewitem.tiles[k].url = processProgress.processed[k].url;
													});
													return imgnewitem;
												})()
											);
											return imgmgr.flush().then(function () {
												return procProj.writeProgress(processProgress);
											});
										});
									}, processProgress.currentIndex);
								}).then(function () {
									totalpr.centerText = "";
									currpr.centerText = "";
									detailmsg.textContent = sres("Progress.Message.ReplenishingInfo");
									var namepanel = getSetNamePanel();
									/// <var name="nameEl" type="HTMLInputElement" />
									var nameEl = namepanel.querySelector(".name");
									nameEl.min = 1;
									var descEl = namepanel.querySelector(".description");
									var projdlg = WinJS.UI.ContentDialog.create(namepanel, sres("Progress.Replenish.ProjectInfo.Title"));
									projdlg.commands.push(new WinJS.UI.ContentDialogCommand(sres("Progress.Item.Save"), null, "save"));
									return projdlg.showAsync().then(function (cmdid) {
										tileProj.name = (nameEl.value || "").trim();
										tileProj.description = (descEl.value || "").trim();
										if ((tileProj.name || "").length < 1) {
											return projdlg.showAsync();
										}
									}).then(function () {
										try { projdlg.dispose(); } catch (e) { }
									});
								}).then(function () {
									detailmsg.textContent = sres("Progress.Message.SavingInfo");
									tileProj.backgroundColor = processData.backgroundColor;
									tileProj.cycleDelay = processData.cycleDelay;
									tileProj.status = Gallery.projectStatus.normal;
									tileProj.showDisplayName = processData.showTileName;
									tileProj.foregroundText = processData.foregroundColor;
									tileProj.showBadge = processData.showBadge;
									return tileProj.save();
								}).then(function () {
									detailmsg.textContent = sres("Progress.Message.CreatingTiles");
									var tilemgr = tileProj.getTileManager();
									var tileId = generateTileId();
									tilemgr.datas = tileId;
									var uicolor = (function () {
										var co = Color.parse(processData.backgroundColor);
										//co.alpha = 255;
										return co.toWinColor();
									})();
									var secondaryTile = new startscreen.SecondaryTile(
										tileId,
										tileProj.name,
										"id=" + tileProj.id,
										new Windows.Foundation.Uri("ms-appx:///Assets/MediumTile.png"),
										startscreen.TileSize.square150x150
									);
									secondaryTile.backgroundColor = uicolor;
									secondaryTile.lockScreenBadgeLogo = new wrt.Foundation.Uri("ms-appx:///Assets/Badge.png");
									if (!tileProj.showBadge) {
										secondaryTile.lockScreenBadgeLogo = new wrt.Foundation.Uri("ms-appx:///images/blanksmall.png");
									}
									secondaryTile.lockScreenDisplayBadgeAndTileText = false;
									var ve = secondaryTile.visualElements;
									ve.showNameOnSquare150x150Logo = tileProj.showDisplayName;
									ve.showNameOnSquare310x310Logo = tileProj.showDisplayName;
									ve.showNameOnWide310x150Logo = tileProj.showDisplayName;
									ve.foregroundText = tileProj.foregroundText ?
										wrt.UI.StartScreen.ForegroundText.dark :
										wrt.UI.StartScreen.ForegroundText.light;
									ve.backgroundColor = uicolor;
									ve.square30x30Logo = new wrt.Foundation.Uri("ms-appx:///Assets/AppIcon.png");
									secondaryTile.roamingEnabled = true;
									var liveTileUpdater = null;
									return tilemgr.save().then(function () {
										return imgmgr.getRange(0, 5, true).then(function (arr) {
											var tilebindings = [];
											const templateName = {
												medium: "TileSquare150x150Image",
												wide: "TileWide310x150Image",
												large: "TileSquare310x310Image"
											};
											(arr || []).forEach(function (imgitem, index) {
												/// <param name="imgitem" type="Gallery.ImageItemSingle" />
												var binding = new LiveTile.TileBinding();
												var keys = Object.keys(imgitem.tiles);
												keys.forEach(function (k) {
													var template = new LiveTile.TileTemplate.Templates[templateName[k]]();
													new LiveTile.TileTemplate.Templates.TileSquare150x150Image().images[0]
													template.images[0] = imgitem.tiles[k].url;
													template.alts[0] = "Tile Gallery Image Index " + index;
													if (tileProj.showBadge) {
														template.branding = LiveTile.TileBranding.logo;
													} else if (tileProj.showDisplayName) {
														template.branding = LiveTile.TileBranding.name;
													} else {
														template.branding = LiveTile.TileBranding.none;
													}
													binding.tiles.push(template);
												});
												tilebindings.push(binding);
											});
											/// <var name="arrfirst" type="Gallery.ImageItemSingle" />
											var arrfirst = arr[0];
											ve.square70x70Logo = ve.square150x150Logo =
												new wrt.Foundation.Uri(arrfirst.tiles.medium.url);
											ve.wide310x150Logo = new wrt.Foundation.Uri(arrfirst.tiles.wide.url);
											ve.square310x310Logo = new wrt.Foundation.Uri(arrfirst.tiles.large.url);
											var notice = wrt.UI.Notifications;
											liveTileUpdater = function () {
												var ltmgr = notice.TileUpdateManager.createTileUpdaterForSecondaryTile(secondaryTile.tileId);
												ltmgr.enableNotificationQueue(true);
												ltmgr.enableNotificationQueueForSquare150x150(true);
												ltmgr.enableNotificationQueueForSquare310x310(true);
												ltmgr.enableNotificationQueueForWide310x150(true);
												tilebindings.forEach(function (item) {
													/// <param name="item" type="LiveTile.TileBinding" />
													var xml = item.getXml();
													var tn = new notice.TileNotification(xml);
													ltmgr.update(tn);
												});
											};
										}).then(function () {
											detailmsg.textContent = sres("Progress.Message.WillPinTiles");
											return Promise.delay(2000);
										});
									}).then(function () {
										detailmsg.textContent = sres("Progress.Message.PinningTiles");
										currpr.centerText = "";
										currpr.value = 0;
										return pinSecondaryTiles([[secondaryTile]]).then(null, null, function (cp) {
											currpr.centerText = sres("Progress.Progress.Current.PinningTiles")
												.replace("{0}", cp.curr)
												.replace("{1}", cp.total);
											currpr.rightText = parseInt(cp.curr / cp.total * 100) + "%";
											currpr.value = cp.curr;
											currpr.max = cp.total;
											if (cp && cp.ispin) {
												liveTileUpdater();
											}
										});
									})
								}).then(function (c) {
									return procProj.delete().then(function () {
										statusbox.showring = false;
										statusbox.status = sres("Progress.Status.Completed");
										pagetitle.textContent = sres("Progress.Page.ProcessedCompleted.Title");
										detailmsg.textContent = sres("Progress.Message.Succeeded");
									});
								}, function (ex) {
									statusbox.showring = false;
									statusbox.status = sres("Progress.Status.Error");
									pagetitle.textContent = sres("Progress.Page.ProcessedError.Title");
									detailmsg.textContent = sres("Progress.Message.Exception")
										.replace("{0}", ex.message || ex);
								});
							})();
							case "edit": return (function () {
								const szkeys = [Gallery.TileSize.medium, Gallery.TileSize.wide, Gallery.TileSize.large];
								/// <param name="tileProj" type="Gallery.Project.SingleProject" />
								/// <var name="imgmgr" type="Gallery.ImageManager" />
								var imgmgr = tileProj.getImageManager();
								/// <var name="imageDataFolder" type="Windows.Storage.StorageFolder" />
								var imageDataFolder = null;
								/// <var name="elderImageList" type="Array" />
								var elderImageList = null;
								/// <var name="elderImageList" type="Array" />
								var newImageList = null;
								var fileDict = [];
								function deleteFile(name) {
									if (typeof fileDict[name] == "undefined") return Promise.as();
									fileDict[name] = parseInt(fileDict[name]) - 1;
									if (parseInt(fileDict[name]) <= 0) {
										return imageDataFolder.getFileAsync(name).then(function (file) {
											return file.deleteAsync();
										}).then(function (res) {
											delete fileDict[name];
										}, function (ex) {
											delete fileDict[name];
										});
									} else return Promise.as();
								}
								return imgmgr.dataFolder().then(function (folder) {
									imageDataFolder = folder;
									return imgmgr.toArray();
								}.bind(this)).then(function (arr) {
									elderImageList = arr;
									newImageList = processData.imageList;
									elderImageList.forEach(function (item, index) {
										/// <param name="item" type="Gallery.ImageItemSingle" />
										var imageitem = item.tiles;
										var keys = Object.keys(item.tiles);
										keys.forEach(function (key) {
											var name = imageitem[key].name;
											fileDict[name] = (fileDict[name] || 0) + 1;
										});
									});
									var diffs = diffArray(newImageList, elderImageList, function (a, b) {
										/// <param name"a" type="Gallery.ImageItemSingle" />
										/// <param name"b" type="Gallery.ImageItemSingle" />
										var ret = (((a.path || "").trim().toLowerCase()) ==
											((b.path || "").trim().toLowerCase()));
										if (!ret) return ret;
										for (var i = 0; i < szkeys.length; i++) {
											var key = szkeys[i];
											var a_td = a.tiles[key], b_td = b.tiles[key];
											ret = a_td.scale == b_td.scale && a_td.offset.x == b_td.offset.x &&
												a_td.offset.y == b_td.offset.y;
											if (!ret) return ret;
										}
										return ret;
									});
									var removeList = diffs.remove || [];
									var moveList = diffs.move || [];
									var insertList = diffs.insert || [];
									var total = removeList.length + insertList.length + moveList.length;
									var current = 0;
									totalpr.max = total;
									totalpr.value = current;
									detailmsg.textContent = sres("Progress.Message.RemovingImages");
									currpr.removeValue();
									currpr.max = removeList.length;
									return forEachAsync(removeList, function (item, index) {
										return forEachAsync(szkeys, function (key) {
											return deleteFile(item.item.tiles[key].name);
										}).then(function () {
											return imgmgr.removeAt(item.index);
										}).then(function () {
											current++;
											totalpr.value = current;
											currpr.value = index;
											return imgmgr.flush();
										});
									}).then(function () {
										currpr.centerText = "";
										detailmsg.textContent = sres("Progress.Message.MovingItems");
										currpr.removeValue();
										currpr.max = moveList.length;
										return forEachAsync(moveList, function (item, index) {
											return imgmgr.move(item.item.from, item.item.to).then(function () {
												current++;
												currpr.value = index;
												totalpr.value = current;
												return imgmgr.flush();
											})
										});
									}).then(function () {
										detailmsg.textContent = sres("Progress.Message.InsertingItems");
										currpr.removeValue();
										currpr.centerText = "";
										if (typeof processProgress.processed === void 0 || processProgress.processed == null) {
											processProgress.processed = {};
											szkeys.forEach(function (key) {
												processProgress.processed[key] = { url: "", name: "" };
											});
										}
										return forEachAsyncReverse(insertList, function (item, index) {
											if (!item) return WinJS.Promise.as();
											return processImageSingle(item.item.path, item.item.tiles, imageDataFolder, function (tsz, i, fname, furl) {
												processProgress.processed = processProgress.processed || {};
												processProgress.processed[tsz] = {
													name: fname,
													url: furl
												};
												switch (tsz) {
													case Gallery.TileSize.large:
														processProgress.currentTile = 0; break;
													case Gallery.TileSize.wide:
														processProgress.currentTile = 2; break;
													case Gallery.TileSize.medium:
														processProgress.currentTile = 1; break;
												}
												switch (tsz) {
													case Gallery.TileSize.large:
														tiletable.setTileImage(0, 2, furl);
														break;
													case Gallery.TileSize.wide:
														tiletable.setTileImage(0, 1, furl);
														break;
													case Gallery.TileSize.medium:
														tiletable.setTileImage(0, 0, furl);
														break;
												}
												try {
													currpr.centerText = sres("Progress.Progress.Current.ProcessingImage.Single.WithProgress").format(
															i + 1, processProgress.currentTile + 1
														);
													currpr.value = i + 1;
												} catch (e) { }
												return procProj.writeProgress(processProgress);
											}, processProgress.currentTile).then(function () {
												processProgress.currentIndex = index - 1;
												totalpr.value = totalpr.value + 1;
												return imgmgr.insert(
													item.index,
													(function (data) {
														var imgnewitem = new Gallery.ImageItemSingle();
														imgnewitem.path = data.path;
														var keys = Object.keys(imgnewitem.tiles);
														keys.forEach(function (k) {
															imgnewitem.tiles[k].offset = data.tiles[k].offset;
															imgnewitem.tiles[k].scale = data.tiles[k].scale;
															imgnewitem.tiles[k].name = processProgress.processed[k].name;
															imgnewitem.tiles[k].url = processProgress.processed[k].url;
														});
														return imgnewitem;
													})(item.item)
												).then(function () {
													processProgress.processed = {};
													szkeys.forEach(function (key) {
														processProgress.processed[key] = { url: "", name: "" };
													});
													return imgmgr.flush().then(function () {
														return procProj.writeProgress(processProgress);
													});
												});
											});
										}, processProgress.currentIndex);
									}).then(function () {
										totalpr.value = totalpr.max;
										detailmsg.textContent = sres("Progress.Message.SavingInfo");
										tileProj.backgroundColor = processData.backgroundColor;
										tileProj.cycleDelay = processData.cycleDelay;
										tileProj.status = Gallery.projectStatus.normal;
										tileProj.showDisplayName = processData.showTileName;
										tileProj.foregroundText = processData.foregroundColor;
										tileProj.showBadge = processData.showBadge;
										return tileProj.save();
									}).then(function () {
										detailmsg.textContent = sres("Progress.Message.CreatingTiles");
										/// <var name="tilemgr" type="Gallery.TileManager" />
										var tilemgr = tileProj.getTileManager();
										return tilemgr.open().then(function () {
											var tileId = tilemgr.datas
											var uicolor = (function () {
												var co = Color.parse(processData.backgroundColor);
												//co.alpha = 255;
												return co.toWinColor();
											})();
											var secondaryTile = new startscreen.SecondaryTile(
												tileId,
												tileProj.name,
												"id=" + tileProj.id,
												new Windows.Foundation.Uri("ms-appx:///Assets/MediumTile.png"),
												startscreen.TileSize.square150x150
											);
											secondaryTile.backgroundColor = uicolor;
											secondaryTile.lockScreenBadgeLogo = new wrt.Foundation.Uri("ms-appx:///Assets/Badge.png");
											if (!tileProj.showBadge) {
												secondaryTile.lockScreenBadgeLogo = new wrt.Foundation.Uri("ms-appx:///images/blanksmall.png");
											}
											secondaryTile.lockScreenDisplayBadgeAndTileText = false;
											var ve = secondaryTile.visualElements;
											ve.showNameOnSquare150x150Logo = tileProj.showDisplayName;
											ve.showNameOnSquare310x310Logo = tileProj.showDisplayName;
											ve.showNameOnWide310x150Logo = tileProj.showDisplayName;
											ve.foregroundText = tileProj.foregroundText ?
												wrt.UI.StartScreen.ForegroundText.dark :
												wrt.UI.StartScreen.ForegroundText.light;
											ve.backgroundColor = uicolor;
											ve.square30x30Logo = new wrt.Foundation.Uri("ms-appx:///Assets/AppIcon.png");
											secondaryTile.roamingEnabled = true;
											var liveTileUpdater = null;
											return imgmgr.getRange(0, 5, true).then(function (arr) {
												var tilebindings = [];
												const templateName = {
													medium: "TileSquare150x150Image",
													wide: "TileWide310x150Image",
													large: "TileSquare310x310Image"
												};
												(arr || []).forEach(function (imgitem, index) {
													/// <param name="imgitem" type="Gallery.ImageItemSingle" />
													var binding = new LiveTile.TileBinding();
													var keys = Object.keys(imgitem.tiles);
													keys.forEach(function (k) {
														var template = new LiveTile.TileTemplate.Templates[templateName[k]]();
														new LiveTile.TileTemplate.Templates.TileSquare150x150Image().images[0]
														template.images[0] = imgitem.tiles[k].url;
														template.alts[0] = "Tile Gallery Image Index " + index;
														if (tileProj.showBadge) {
															template.branding = LiveTile.TileBranding.logo;
														} else if (tileProj.showDisplayName) {
															template.branding = LiveTile.TileBranding.name;
														} else {
															template.branding = LiveTile.TileBranding.none;
														}
														binding.tiles.push(template);
													});
													tilebindings.push(binding);
												});
												/// <var name="arrfirst" type="Gallery.ImageItemSingle" />
												var arrfirst = arr[0];
												ve.square70x70Logo = ve.square150x150Logo =
													new wrt.Foundation.Uri(arrfirst.tiles.medium.url);
												ve.wide310x150Logo = new wrt.Foundation.Uri(arrfirst.tiles.wide.url);
												ve.square310x310Logo = new wrt.Foundation.Uri(arrfirst.tiles.large.url);
												var notice = wrt.UI.Notifications;
												liveTileUpdater = function () {
													var ltmgr = notice.TileUpdateManager.createTileUpdaterForSecondaryTile(secondaryTile.tileId);
													ltmgr.enableNotificationQueue(true);
													ltmgr.enableNotificationQueueForSquare150x150(true);
													ltmgr.enableNotificationQueueForSquare310x310(true);
													ltmgr.enableNotificationQueueForWide310x150(true);
													tilebindings.forEach(function (item) {
														/// <param name="item" type="LiveTile.TileBinding" />
														var xml = item.getXml();
														var tn = new notice.TileNotification(xml);
														ltmgr.update(tn);
													});
												};
											}).then(function () {
												detailmsg.textContent = sres("Progress.Message.WillPinTiles");
												return Promise.delay(2000);
											}).then(function () {
												detailmsg.textContent = sres("Progress.Message.PinningTiles");
												currpr.centerText = "";
												currpr.value = 0;
												return pinSecondaryTiles([[secondaryTile]]).then(null, null, function (cp) {
													currpr.centerText = sres("Progress.Progress.Current.PinningTiles")
														.replace("{0}", cp.curr)
														.replace("{1}", cp.total);
													currpr.rightText = parseInt(cp.curr / cp.total * 100) + "%";
													currpr.value = cp.curr;
													currpr.max = cp.total;
													if (cp && cp.ispin) {
														liveTileUpdater();
													}
												});
											})
										})
									});
								}).then(function (c) {
									return procProj.delete().then(function () {
										statusbox.showring = false;
										statusbox.status = sres("Progress.Status.Completed");
										pagetitle.textContent = sres("Progress.Page.ProcessedCompleted.Title");
										detailmsg.textContent = sres("Progress.Message.Succeeded");
									});
								}, function (ex) {
									statusbox.showring = false;
									statusbox.status = sres("Progress.Status.Error");
									pagetitle.textContent = sres("Progress.Page.ProcessedError.Title");
									detailmsg.textContent = sres("Progress.Message.Exception")
										.replace("{0}", ex.message || ex);
								});
							})();
						}
					} break;
					case Gallery.ProjectType.multiple: {
						tiletable.setSize(processData.column, processData.row);
						tileback.style.width = tiletable.getForeWidth() + "px";
						tileback.style.height = tiletable.getForeHeight() + "px";
						tiletable.setTilesSize(processData.tilesSize);
						switch (action) {
							case "new": return (function () {
								/** @type {Gallery.ImageManager} */
								var imgmgr = tileProj.getImageManager();
								return imgmgr.dataFolder().then(function (folder) {
									return forEachAsync(processData.imageList, function (item, index) {
										detailmsg.textContent = sres("Progress.Message.ProcessingImage").format(item.path);
										totalpr.centerText = sres("Progress.Progress.Total.ProcessingImage").replace("{0}", index + 1).replace("{1}", processData.imageList.length);
										currpr.centerText = sres("Progress.Progress.Current.ProcessingImage").replace("{0}", new Position(processProgress.currentTile.x, processProgress.currentTile.y));
										currpr.value = 0;
										processProgress.processed = resizeArray(
											processProgress.processed,
											processData.row,
											function () { return createArray(processData.column, function () { return new Object(); }); }
										);
										processProgress.processed.forEach(function (arr, index) {
											processProgress.processed[index] = resizeArray(arr, processData.column, function () { return new Object(); });
										});
										return processImageMultiple(item.path, item.scale, item.offset, processData.tilesSize, folder, function (
											x, y, tsz, name, url, curr, total
										) {
											try {
												var currPrecent = curr / total;
												currpr.rightText = parseInt(currPrecent * 100) + "%";
												currpr.max = total;
												currpr.value = curr;
												var nowPercent = (index + currPrecent) / processData.imageList.length;
												totalpr.rightText = parseInt(nowPercent * 100) + "%";
												totalpr.max = processData.imageList.length * 100;
												totalpr.value = processData.imageList.length * 100 * nowPercent;
												if (processData.tilesSize[y][x] == tsz) {
													tiletable.setTileImage(x, y, url);
												}
												if (typeof processProgress.processed[y][x] !== "object" ||
													processProgress.processed[y][x] == null ||
													processProgress.processed[y][x] == void 0)
													processProgress.processed[y][x] = {};
												processProgress.processed[y][x][tsz] = {
													name: name,
													url: url
												};
											} catch (e) { }
											processProgress.currentTile = getNextTileMultiple(processData.tilesSize, x, y, tsz);
											try {
												currpr.centerText = sres("Progress.Progress.Current.ProcessingImage.WithProgress")
													.replace("{0}", new Position(x, y))
													.replace("{1}", new Position(processProgress.currentTile.x, processProgress.currentTile.y))
													.replace("{2}", curr)
													.replace("{3}", total);
											} catch (e) { }
											processProgress.currentIndex = (function () {
												if (processProgress.currentTile.x == 0 && processProgress.currentTile.y == 0) {
													return processProgress.currentIndex + 1;
												} else return processProgress.currentIndex;
											})();
											return procProj.writeProgress(processProgress);
										}, processProgress.currentTile.x, processProgress.currentTile.y).then(function (tileImageData) {
											imgmgr.push(
												new Gallery.ImageItem({
													path: item.path,
													scale: item.scale,
													offset: item.offset,
													datas: processProgress.processed
												})
											);
											processProgress.processed = buildMatrix(processData.row, processData.column, function () { return new Object(); });
											return imgmgr.flush();
										});
									}, processProgress.currentIndex);
								}).then(function () {
									totalpr.centerText = "";
									currpr.centerText = "";
									detailmsg.textContent = sres("Progress.Message.ReplenishingInfo");
									var namepanel = getSetNamePanel();
									var nameEl = namepanel.querySelector(".name");
									var descEl = namepanel.querySelector(".description");
									var projdlg = WinJS.UI.ContentDialog.create(namepanel, sres("Progress.Replenish.ProjectInfo.Title"));
									projdlg.commands.push(new WinJS.UI.ContentDialogCommand(sres("Progress.Item.Save"), null, "save"));
									return projdlg.showAsync().then(function (cmdid) {
										tileProj.name = (nameEl.value || "").trim();
										tileProj.description = (descEl.value || "").trim();
									}).then(function () {
										try { projdlg.dispose(); } catch (e) { }
									});
								}).then(function () {
									detailmsg.textContent = sres("Progress.Message.SavingInfo");
									tileProj.backgroundColor = processData.backgroundColor;
									tileProj.cycleDelay = processData.cycleDelay;
									tileProj.row = processData.row;
									tileProj.column = processData.column;
									tileProj.tilesSize = processData.tilesSize;
									tileProj.status = Gallery.projectStatus.normal;
									return tileProj.save();
								}).then(function () {
									detailmsg.textContent = sres("Progress.Message.CreatingTiles");
									var tilemgr = tileProj.getTileManager();
									tilemgr.datas = buildMatrix(
										processData.row,
										processData.column,
										function () { return null; }
									);
									for (var i = 0; i < tilemgr.datas.length; i++) {
										var col = tilemgr.datas[i];
										for (var j = 0; j < col.length; j++) {
											var sz = processData.tilesSize[i][j];
											switch (sz) {
												case Gallery.TileSize.medium:
												case Gallery.TileSize.wide:
												case Gallery.TileSize.large:
													break;
												default:
													tilemgr.datas[i][j] = void 0;
													continue;
											}
											tilemgr.datas[i][j] = generateTileId();
										}
									}
									var secondaryTiles = buildMatrix(
										processData.row,
										processData.column,
										function () { return null; }
									);
									var uicolor = (function () {
										var co = Color.parse(processData.backgroundColor);
										//co.alpha = 255;
										return co.toWinColor();
									})();
									for (var i = 0; i < secondaryTiles.length; i++) {
										var col = secondaryTiles[i];
										for (var j = 0; j < col.length; j++) {
											var tileId = tilemgr.datas[i][j];
											if (!tileId) {
												col[j] = void 0;
												continue;
											}
											var initTileSize = startscreen.TileSize.square150x150;
											var sz = processData.tilesSize[i][j];
											switch (sz) {
												case Gallery.TileSize.wide:
												case Gallery.TileSize.large:
													initTileSize = startscreen.TileSize.wide310x150; break;
											}
											col[j] = new startscreen.SecondaryTile(
												tileId,
												"z TileGallery" + ((tileProj.name || "").length > 0 ? (" - " + tileProj.name.trim()) : ""),
												"id=" + tileProj.id,
												new Windows.Foundation.Uri("ms-appx:///Assets/MediumTile.png"),
												initTileSize
											);
											/** @type {Windows.UI.StartScreen.SecondaryTile */
											var item = col[j];
											item.backgroundColor = uicolor;
											item.lockScreenBadgeLogo = new wrt.Foundation.Uri("ms-appx:///Assets/Badge.png");
											item.lockScreenDisplayBadgeAndTileText = false;
											var ve = item.visualElements;
											ve.showNameOnSquare150x150Logo = false;
											ve.showNameOnSquare310x310Logo = false;
											ve.showNameOnWide310x150Logo = false;
											ve.backgroundColor = uicolor;
											ve.square30x30Logo = new wrt.Foundation.Uri("ms-appx:///Assets/AppIcon.png");
											item.roamingEnabled = true;
										}
									}
									return tilemgr.save().then(function () {
										return imgmgr.at(0).then(function (item) {
											var mtx = item.datas;
											for (var i = 0; i < secondaryTiles.length; i++) {
												var col = secondaryTiles[i];
												for (var j = 0; j < col.length; j++) {
													var tileObj = secondaryTiles[i][j];
													if (!tileObj) continue;
													var tileVE = tileObj.visualElements;
													var tileImages = item.datas[i][j];
													var supportKeys = Object.keys(tileImages);
													supportKeys.forEach(function (sz) {
														switch (sz) {
															case Gallery.TileSize.medium:
																tileVE.square70x70Logo =
        														tileVE.square150x150Logo =
																	new wrt.Foundation.Uri(tileImages[sz].url); break;
															case Gallery.TileSize.wide:
																tileVE.wide310x150Logo = new wrt.Foundation.Uri(tileImages[sz].url); break;
															case Gallery.TileSize.large:
																tileVE.square310x310Logo = new wrt.Foundation.Uri(tileImages[sz].url); break;
														}
													});
													if (supportKeys.indexOf(Gallery.TileSize.wide) === -1) {
														tileVE.wide310x150Logo = new wrt.Foundation.Uri("ms-appx:///Assets/WideTile.png");
														tileVE.showNameOnWide310x150Logo = true;
													}
													if (supportKeys.indexOf(Gallery.TileSize.large) === -1) {
														tileVE.square310x310Logo = new wrt.Foundation.Uri("ms-appx:///Assets/LargeTile.png");
														tileVE.showNameOnSquare310x310Logo = true;
													}
												}
											}
										}).then(function () {
											detailmsg.textContent = sres("Progress.Message.WillPinTiles");
											return Promise.delay(2000);
										});
									}).then(function () {
										detailmsg.textContent = sres("Progress.Message.PinningTiles");
										currpr.centerText = "";
										currpr.value = 0;
										return pinSecondaryTiles(secondaryTiles).then(null, null, function (cp) {
											currpr.centerText = sres("Progress.Progress.Current.PinningTiles")
												.replace("{0}", cp.curr)
												.replace("{1}", cp.total);
											currpr.rightText = parseInt(cp.curr / cp.total * 100) + "%";
											currpr.value = cp.curr;
											currpr.max = cp.total;
										});
									})
								}).then(function (c) {
									return procProj.delete().then(function () {
										statusbox.showring = false;
										statusbox.status = sres("Progress.Status.Completed");
										pagetitle.textContent = sres("Progress.Page.ProcessedCompleted.Title");
										detailmsg.textContent = sres("Progress.Message.Succeeded");
									});
								}, function (ex) {
									statusbox.showring = false;
									statusbox.status = sres("Progress.Status.Error");
									pagetitle.textContent = sres("Progress.Page.ProcessedError.Title");
									detailmsg.textContent = sres("Progress.Message.Exception")
										.replace("{0}", ex.message || ex);
								});
							})(); break;
							case "edit": (function () {
								/// <param name="tileProj" type="Gallery.Project.Multiple" />
								var isGlobalChange = false;
								if (parseInt(processData.row) != parseInt(tileProj.row) ||
									parseInt(processData.column) != parseInt(tileProj.column)) {
									isGlobalChange = true;
								}
								if (!isGlobalChange) {
									for (var i = 0; i < processData.tilesSize.length; i++) {
										var newCol = processData.tilesSize[i];
										var eldCol = tileProj.tilesSize[i];
										for (var j = 0; j < newCol.length; j++) {
											var newSize = newCol[j] || "none";
											var eldSize = eldCol[j] || "none";
											if (newSize != eldSize) {
												isGlobalChange = true;
												break;
											}
										}
										if (isGlobalChange) break;
									}
								}
								/// <var name="imgmgr" type="Gallery.ImageManager" />
								var imgmgr = tileProj.getImageManager();
								/// <var name="imageDataFolder" type="Windows.Storage.StorageFolder" />
								var imageDataFolder = null;
								/// <var name="elderImageList" type="Array" />
								var elderImageList = null;
								/// <var name="elderImageList" type="Array" />
								var newImageList = null;
								var fileDict = [];
								function deleteFile(name) {
									if (typeof fileDict[name] == "undefined") return Promise.as();
									fileDict[name] = parseInt(fileDict[name]) - 1;
									if (parseInt(fileDict[name]) <= 0) {
										return imageDataFolder.getFileAsync(name).then(function (file) {
											return file.deleteAsync();
										}).then(function (res) {
											delete fileDict[name];
										}, function (ex) {
											delete fileDict[name];
										});
									} else return Promise.as();
								}
								return imgmgr.dataFolder().then(function (folder) {
									imageDataFolder = folder;
									return imgmgr.toArray();
								}.bind(this)).then(function (arr) {
									elderImageList = arr;
									newImageList = processData.imageList;
									elderImageList.forEach(function (item, index) {
										var imageitem = item.datas;
										imageitem.forEach(function (col) {
											col.forEach(function (cell, index) {
												var sizeKeys = Object.keys(cell);
												sizeKeys.forEach(function (size) {
													switch (size) {
														case Gallery.TileSize.medium:
														case Gallery.TileSize.wide:
														case Gallery.TileSize.large:
															var filename = cell[size].name;
															fileDict[filename] = (fileDict[filename] || 0) + 1;
															break;
													}
												});
											});
										});
									});
									var diffs = diffArray(newImageList, elderImageList, function (a, b) {
										return a.path.trim().toLowerCase() == b.path.trim().toLowerCase() &&
											parseFloat(a.scale) == parseFloat(b.scale) &&
											a.offset.x == b.offset.x && a.offset.y == b.offset.y;
									});
									var removeList = diffs.remove || [];
									var moveList = diffs.move || [];
									var insertList = diffs.insert || [];
									var total = removeList.length + insertList.length + moveList.length;
									var current = 0;
									if (isGlobalChange) {
										total += newImageList.length;
									}
									totalpr.max = total;
									totalpr.value = current;
									detailmsg.textContent = sres("Progress.Message.RemovingImages");
									currpr.removeValue();
									currpr.max = removeList.length;
									return forEachAsync(removeList, function (item, index) {
										return forEachMatrixAsync(item.item.datas, function (cell, y, x) {
											var szKeys = Object.keys(cell);
											return forEachAsync(szKeys, function (sz, i) {
												switch (sz) {
													case Gallery.TileSize.medium:
													case Gallery.TileSize.wide:
													case Gallery.TileSize.large:
														currpr.centerText = sres("Progress.Message.DeletingFile").format(cell[sz].name);
														return deleteFile(cell[sz].name);
												}
											});
										}).then(function () {
											return imgmgr.removeAt(item.index);
										}).then(function () {
											current++;
											totalpr.value = current;
											currpr.value = index;
											return imgmgr.flush();
										});
									}).then(function () {
										currpr.centerText = "";
										detailmsg.textContent = sres("Progress.Message.MovingItems");
										currpr.removeValue();
										currpr.max = moveList.length;
										return forEachAsync(moveList, function (item, index) {
											return imgmgr.move(item.item.from, item.item.to).then(function () {
												current++;
												currpr.value = index;
												totalpr.value = current;
												return imgmgr.flush();
											})
										});
									}).then(function () {
										detailmsg.textContent = sres("Progress.Message.InsertingItems");
										currpr.removeValue();
										currpr.centerText = "";
										if (typeof processProgress.processed === void 0 || processProgress.processed == null) {
											processProgress.processed = buildMatrix(processData.row, processData.column, function () { return new Object(); });
										}
										return forEachAsyncReverse(insertList, function (item, index) {
											if (isGlobalChange) {
												return imgmgr.insert(item.index, item.item).then(function () {
													current++;
													processProgress.currentIndex = index - 1;
												});
											} else {
												return processImageMultiple(item.item.path, item.item.scale, item.item.offset, processData.tilesSize, imageDataFolder, function (
													x, y, tsz, name, url, curr, total
												) {
													if (typeof processProgress.processed[y][x] !== "object" ||
														processProgress.processed[y][x] == null) {
														processProgress.processed[y][x] = {};
													}
													processProgress.processed[y][x][tsz] = {
														name: name,
														url: url
													};
													processProgress.currentTile = getNextTileMultiple(processData.tilesSize, x, y, tsz);
													currpr.max = total;
													currpr.value = curr;
													if (processData.tilesSize[y][x] == tsz) {
														tiletable.setTileImage(x, y, url);
													}
													try {
														currpr.centerText =
															sres("Progress.Progress.Current.ProcessingImage.WithProgress")
															.replace("{0}", new Position(x, y))
															.replace("{1}", new Position(
																processProgress.currentTile.x,
																processProgress.currentTile.y
															))
															.replace("{2}", curr)
															.replace("{3}", total);
													} catch (e) { }
													return procProj.writeProgress(processProgress);
												}, processProgress.currentTile.x, processProgress.currentTile.y)
													.then(function () {
														return Promise.as().then(function () {
															return imgmgr.insert(item.index,
																new Gallery.ImageItem({
																	path: item.item.path,
																	scale: item.item.scale,
																	offset: item.item.offset,
																	datas: processProgress.processed
																})
															);
														}).then(function () {
															processProgress.processed = buildMatrix(processData.row, processData.column, function () { return new Object(); });
															current++;
															totalpr.value = current;
															processProgress.currentIndex = index - 1;
															return imgmgr.flush();
														});
													});
											}
										}, processProgress.currentIndex);
									}).then(function () {
										detailmsg.textContent = sres("Progress.Message.ReGenerateItems");
										currpr.removeValue();
										currpr.centerText = "";
										if (processProgress.currentIndex < 0) processProgress.currentIndex = 0;
										if (typeof processProgress.processed === void 0 || processProgress.processed == null) {
											processProgress.processed = buildMatrix(processData.row, processData.column, function () { return new Object(); });
										}
										if (isGlobalChange) {
											return forEachAsync(newImageList, function (item, index) {
												return imgmgr.at(index).then(function (elderItem) {
													return forEachMatrixAsync(elderItem.datas, function (i, y, x) {
														var keys = Object.keys(i);
														var names = [];
														keys.forEach(function (k) {
															if (!i[k]) return;
															names.push(i[k].name);
														});
														return forEachAsync(names, function (name) {
															return deleteFile(name);
														});
													});
												}).then(function () {
													return processImageMultiple(item.path, item.scale, item.offset, processData.tilesSize, imageDataFolder, function (
														x, y, tsz, name, url, curr, total
													) {
														if (typeof processProgress.processed[y][x] !== "object" ||
															processProgress.processed[y][x] == null) {
															processProgress.processed[y][x] = {};
														}
														processProgress.processed[y][x][tsz] = {
															name: name,
															url: url
														};
														processProgress.currentTile = getNextTileMultiple(processData.tilesSize, x, y, tsz);
														currpr.max = total;
														currpr.value = curr;
														if (processData.tilesSize[y][x] == tsz) {
															tiletable.setTileImage(x, y, url);
														}
														try {
															currpr.centerText =
																sres("Progress.Progress.Current.ProcessingImage.WithProgress")
																.replace("{0}", new Position(x, y))
																.replace("{1}", new Position(
																	processProgress.currentTile.x,
																	processProgress.currentTile.y
																))
																.replace("{2}", curr)
																.replace("{3}", total);
														} catch (e) { }
														return procProj.writeProgress(processProgress);
													}, processProgress.currentTile.x, processProgress.currentTile.y)
												}).then(function () {
													return imgmgr.set(index,
														new Gallery.ImageItem({
															path: item.path,
															scale: item.scale,
															offset: item.offset,
															datas: processProgress.processed
														})
													);
												}).then(function () {
													processProgress.processed = buildMatrix(processData.row, processData.column, function () { return new Object(); });
													current++;
													totalpr.value = current;
													processProgress.currentIndex = index - 1;
													return imgmgr.flush();
												});
											}, processProgress.currentIndex);
										}
									}).then(function () {
										totalpr.value = totalpr.max;
										detailmsg.textContent = sres("Progress.Message.SavingInfo");
										tileProj.backgroundColor = processData.backgroundColor;
										tileProj.cycleDelay = processData.cycleDelay;
										tileProj.row = processData.row;
										tileProj.column = processData.column;
										tileProj.tilesSize = processData.tilesSize;
										tileProj.status = Gallery.projectStatus.normal;
										return tileProj.save();
									}).then(function () {
										detailmsg.textContent = sres("Progress.Message.CreatingTiles");
										/// <var name="tilemgr" type="Gallery.TileManager" />
										var tilemgr = tileProj.getTileManager();
										return tilemgr.open().then(function () {
											return imgmgr.at(0)
										}).then(function (imgdata) {
											var imgs = imgdata.datas;
											tilemgr.datas.forEach(function (item, index) {
												tilemgr.datas[index] = resizeArray(item, tileProj.column, void 0);
											});
											tilemgr.datas = resizeArray(tilemgr.datas, tileProj.row, function () { return createArray(tileProj.column, void 0); });
											var idQueue = [];
											for (var i = 0; i < tileProj.row; i++) {
												var tileCol = tilemgr.datas[i];
												for (var j = 0; j < tileProj.column; j++) {
													var tileId = tileCol[j];
													var tileSize = processData.tilesSize[i][j];
													if ((tileSize || "none") == "none") {
														if (tileId) idQueue.push(tileId);
														tileCol[j] = void 0;
														continue;
													}
													if (!tileId) {
														var existId = idQueue.pop();
														if (!existId) existId = generateTileId();
														tileCol[j] = existId;
													}
												}
											}
											var stileMatrix = buildMatrix(tileProj.row, tileProj.column, void 0);
											var uicolor = (function () {
												var co = Color.parse(processData.backgroundColor);
												//co.alpha = 255;
												return co.toWinColor();
											})();
											for (var i = 0; i < tileProj.row; i++) {
												var tileIdCol = tilemgr.datas[i];
												for (var j = 0; j < tileProj.column; j++) {
													var tileId = tileIdCol[j];
													if (!tileId) continue;
													var st = null;
													var initTileSize = startscreen.TileSize.square150x150;
													var sz = processData.tilesSize[i][j];
													switch (sz) {
														case Gallery.TileSize.wide:
														case Gallery.TileSize.large:
															initTileSize = startscreen.TileSize.wide310x150; break;
													}
													stileMatrix[i][j] = st = new startscreen.SecondaryTile(
														tileId,
														"z TileGallery" + ((tileProj.name || "").length > 0 ? (" - " + tileProj.name.trim()) : ""),
														"id=" + tileProj.id,
														new Windows.Foundation.Uri("ms-appx:///Assets/MediumTile.png"),
														initTileSize
													);
													var ve = st.visualElements;
													st.backgroundColor = uicolor;
													st.lockScreenBadgeLogo = new wrt.Foundation.Uri("ms-appx:///Assets/Badge.png");
													st.lockScreenDisplayBadgeAndTileText = false;
													ve.showNameOnSquare150x150Logo = false;
													ve.showNameOnSquare310x310Logo = false;
													ve.showNameOnWide310x150Logo = false;
													ve.backgroundColor = uicolor;
													ve.square30x30Logo = new wrt.Foundation.Uri("ms-appx:///Assets/AppIcon.png");
													st.roamingEnabled = true;
													var tileImages = imgs[i][j];
													var supportKeys = Object.keys(tileImages);
													supportKeys.forEach(function (sz) {
														switch (sz) {
															case Gallery.TileSize.medium:
																ve.square70x70Logo =
        														ve.square150x150Logo =
																	new wrt.Foundation.Uri(tileImages[sz].url); break;
															case Gallery.TileSize.wide:
																ve.wide310x150Logo = new wrt.Foundation.Uri(tileImages[sz].url); break;
															case Gallery.TileSize.large:
																ve.square310x310Logo = new wrt.Foundation.Uri(tileImages[sz].url); break;
														}
													});
													if (supportKeys.indexOf(Gallery.TileSize.wide) === -1) {
														ve.wide310x150Logo = new wrt.Foundation.Uri("ms-appx:///Assets/WideTile.png");
														ve.showNameOnWide310x150Logo = true;
													}
													if (supportKeys.indexOf(Gallery.TileSize.large) === -1) {
														ve.square310x310Logo = new wrt.Foundation.Uri("ms-appx:///Assets/LargeTile.png");
														ve.showNameOnSquare310x310Logo = true;
													}
												}
											}
											detailmsg.textContent = sres("Progress.Message.WillPinTiles");
											currpr.removeValue();
											currpr.centerText = "";
											return Promise.delay(2000).then(function () {
												return tilemgr.save().then(function () {
													return pinSecondaryTiles(stileMatrix);
												}).then(null, null, function (cp) {
													currpr.centerText = sres("Progress.Progress.Current.PinningTiles")
														.replace("{0}", cp.curr)
														.replace("{1}", cp.total);
													currpr.rightText = parseInt(cp.curr / cp.total * 100) + "%";
													currpr.value = cp.curr;
													currpr.max = cp.total;
												});
											});
										});
									});
								}).then(function (c) {
									return procProj.delete().then(function () {
										statusbox.showring = false;
										statusbox.status = sres("Progress.Status.Completed");
										pagetitle.textContent = sres("Progress.Page.ProcessedCompleted.Title");
										detailmsg.textContent = sres("Progress.Message.Succeeded");
									});
								}, function (ex) {
									statusbox.showring = false;
									statusbox.status = sres("Progress.Status.Error");
									pagetitle.textContent = sres("Progress.Page.ProcessedError.Title");
									detailmsg.textContent = sres("Progress.Message.Exception")
										.replace("{0}", ex.message || ex);
								});
							})(); break;
						}
					} break;
				}
				return Promise.as();
			}).then(function (c) {
				renewPromise.cancel();
				ExecutionLock.Foreground.release();
				btnhome.disabled = false;
			}, function (ex) {
				ExecutionLock.Foreground.release();
				btnhome.disabled = false;
			})
		},

		unload: function () {
			// TODO: 响应导航到其他页。
		},

		updateLayout: function (element) {
			/// <param name="element" domElement="true" />

			// TODO: 响应布局的更改。
		}
	});
})();
