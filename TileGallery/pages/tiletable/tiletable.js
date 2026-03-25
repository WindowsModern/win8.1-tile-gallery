// 有关“页面控制”模板的简介，请参阅以下文档:
// http://go.microsoft.com/fwlink/?LinkId=232511
/// <reference path="//Microsoft.WinJS.2.0/js/base.js" />
/// <reference path="//Microsoft.WinJS.2.0/js/ui.js" />
(function (global) {
	"use strict";
	/** @constant {number} TILE_SMALL - 小磁贴尺寸 */
	var TILE_SMALL = 56;
	/** @constant {number} TILE_MEDIUM - 中等磁贴尺寸 */
	var TILE_MEDIUM = 120;
	/** @constant {number} TILE_LARGE - 大磁贴尺寸 */
	var TILE_LARGE = 248;
	/** @constant {number} TILE_GAP - 磁贴间隔 */
	var TILE_GAP = 8;
	/** @type {string} 当前背景颜色 */
	var currentBackground = "#0078d7";
	/** @type {{row: number, column: number}} 当前磁贴表尺寸 */
	var currentSize = {
		row: 0,
		column: 0
	};
	/**
	 * 创建数组
	 * @param {number} nLength - 数组长度
	 * @param {any|function(number):any} dflt - 默认值或生成函数
	 * @returns {Array} 新数组
	 */
	function createArray(nLength, dflt) {
		nLength = parseInt(nLength);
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
		newLength = parseInt(newLength);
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
		row = parseInt(row);
		column = parseInt(column);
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
	 * 图像磁贴信息。实际上并没有使用。
	 * @class ImageTilesInfo
	 * @constructor
	 */
	function ImageTilesInfo() {
		this.startOffset = new Position(0, 0);
		this.imageScale = 0;
		this.size = {
			row: 0,
			column: 0
		};
		this.tiles = [];
	}
	/**
	 * 单个磁贴信息。
	 * @class TileInfo
	 * @constructor
	 */
	function TileInfo() {
		/** @type {string} 磁贴尺寸（"medium"|"wide"|"large"） */
		this.size = "medium"; // medium, wide, large
		/** @type {Position} 磁贴位置 */
		this.position = new Position(0, 0);
	}
	/**
	 * 将值限制在最小值和最大值之间。
	 * @param {number} value - 要限制的值
	 * @param {number} min - 最小值
	 * @param {number} max - 最大值
	 * @returns {number} 限制后的值
	 */
	function clamp(value, min, max) {
		return Math.max(min, Math.min(max, value));
	}
	/** @type {boolean} 图像有效性标志 */
	var _isvalid = false;
	/** @type {WinJS.Resources} WinJS 资源命名空间 */
	var res = WinJS.Resources;
	/** @type {boolean} 是否居中显示磁贴表 */
	var centerShow = false;
	WinJS.UI.Pages.define("/pages/tiletable/tiletable.html", {
		/**
		 * 磁贴尺寸二维数组。
		 * 存储方式 [<row(y)>] [<column(x)>] store tile size
		 * @type {Array<Array<string>>}
		 */
		tileDatas: [], // [<row(y)>] [<column(x)>] store tile size
		/**
		 * 磁贴图像数据二维数组。
		 * 存储方式 [<row(y)>] [<column(x)>] store images url { <size>: <url> }.
		 * @type {Array<Array<Object>>}
		 */
		tileImages: [], // [<row(y)>] [<column(x)>] store images url { <size>: <url> }.
		/**
		 * 背景图像源。请将该成员视为私有成员，不要修改
		 * @type {string}
		 * @private
		 */
		srcImage: "",
		/**
		 * 是否为 Windows 10 模式。请在此设置。
		 * @type {boolean}
		 */
		isWin10Mode: false,
		/**
		 * 是否启用变更回调。当载入图片时该选项为假，否则为真
		 * @type {boolean}
		 */
		enableChangeCallback: true,
		/**
		 * 是否禁用上下文菜单。
		 * @type {boolean}
		 * @private
		 */
		_disableContextMenu: false,
		/**
		 * 是否为仅查看模式。
		 * @type {boolean}
		 * @private
		 */
		_showOnly: false,
		enableTileTranslateFromBottom: Windows.Storage.ApplicationData.current.localSettings.values["enableTileTranslateFromBottom"] || false,
		/**
		 * 设置磁贴表的行列数。
		 * @param {number} col - 列数
		 * @param {number} row - 行数
		 */
		setSize: function (col, row) {
			currentSize.row = row;
			currentSize.column = col;
			this.tileDatas = resizeArray(this.tileDatas, row, function (i) {
				return createArray(col, "medium");
			});
			for (var i = 0; i < row; i++) {
				this.tileDatas[i] = resizeArray(this.tileDatas[i], col, "medium");
			}
			for (var i = 0; i < row; i++) {
				for (var j = 0; j < col; j++) {
					var ts = this.tileDatas[i][j] || "none";
					switch (ts) {
						case "medium":
							break;
						case "wide":
							if (j + 1 < this.tileDatas[i].length)
								this.tileDatas[i][j + 1] = void 0;
							else this.tileDatas[i][j] = "medium";
							break;
						case "large":
							try {
								if (!(j + 1 < this.tileDatas[i].length && i + 1 < this.tileDatas.length))
									throw "Error: out of range";
								this.tileDatas[i][j + 1] = void 0;
								this.tileDatas[i + 1][j] = void 0;
								this.tileDatas[i + 1][j + 1] = void 0;
							} catch (e) {
								this.tileDatas[i][j] = "medium";
								if (j + 1 < this.tileDatas[i].length) this.tileDatas[i][j + 1] = "medium";
								if (i + 1 < this.tileDatas.length) this.tileDatas[i + 1][j] = "medium";
								if (j + 1 < this.tileDatas[i].length && i + 1 < this.tileDatas.length)
									this.tileDatas[i + 1][j + 1] = "medium";
							}
							break;
						case "none":
							if (j - 1 >= 0 && (
								this.tileDatas[i][j - 1] == "wide" ||
								this.tileDatas[i][j - 1] == "large"
							)) this.tileDatas[i][j] = void 0;
							else if (i - 1 >= 0 && this.tileDatas[i - 1][j] == "large")
								this.tileDatas[i][j] = void 0;
							else if (i - 1 >= 0 && j - 1 >= 0 && this.tileDatas[i - 1][j - 1] == "large")
								this.tileDatas[i][j] = void 0;
							else this.tileDatas[i][j] = "medium";
							break;
					}
				}
			}
			var container = document.querySelector(".tiletable.page .container");
			var fore = document.getElementById("tiletable-fore");
			var b_top = container.querySelector(".shade.top");
			var b_left = container.querySelector(".shade.left");
			var b_right = container.querySelector(".shade.right");
			var b_bottom = container.querySelector(".shade.bottom");
			var truewidth = TILE_MEDIUM * col + TILE_GAP * (col - 1);
			var trueheight = TILE_MEDIUM * row + TILE_GAP * (row - 1);
			var wstr = truewidth + "px";
			var hstr = trueheight + "px";
			fore.style.width = wstr;
			fore.style.height = hstr;
			if (centerShow) {
				var bodyrect = container.getBoundingClientRect();
				var offsetX = 0;
				var offsetY = 0;
				if (truewidth > bodyrect.width) {
					offsetX = 0;
				} else {
					offsetX = Math.floor((bodyrect.width - truewidth) / 2);
				}
				if (trueheight > bodyrect.height) {
					offsetY = 0;
				} else {
					offsetY = Math.floor((bodyrect.height - trueheight) / 2);
				}
				fore.style.left = offsetX + "px";
				fore.style.top = offsetY + "px";
				//fore.style.transform = "none";
				b_right.style.height = b_left.style.height = "100%";
				b_right.style.width = b_left.style.width = "calc((100% - {width}) * 0.5)".replace("{width}", wstr);
				b_bottom.style.width = b_top.style.width = "{width}".replace("{width}", wstr);
				b_bottom.style.height = b_top.style.height = "calc((100% - {height}) * 0.5)".replace("{height}", hstr);
				b_right.style.right = "0";
				b_bottom.style.bottom = "0";
				b_right.style.left = "auto";
				b_bottom.style.top = "auto";
				b_top.style.left = b_bottom.style.left = "";
				b_top.style.transform = b_bottom.style.transform = "";
				b_top.style.transform = b_bottom.style.transform =
					b_left.style.transform = b_right.style.transform = "";
				b_top.style.right = b_bottom.style.right =
					b_left.style.right = b_right.style.right =
					b_top.style.bottom = b_bottom.style.bottom =
					b_left.style.bottom = b_right.style.bottom = "";
				b_top.style.top = b_bottom.style.top =
					b_left.style.top = b_right.style.top =
					b_top.style.left = b_bottom.style.left =
					b_left.style.left = b_right.style.left = "";
				if (offsetX == 0) {
					b_right.style.right = "auto";
					b_left.style.width = 0;
					b_right.style.width = (container.scrollWidth - truewidth) + "px";
					b_right.style.left = wstr;
					b_top.style.transform = b_bottom.style.transform = "none";
					b_top.style.left = b_bottom.style.left = 0;
				}
				if (offsetY == 0) {
					b_bottom.style.bottom = "auto";
					b_top.style.height = 0;
					b_bottom.style.height = (container.scrollHeight - trueheight) + "px";
					b_bottom.style.top = hstr;
					b_right.style.height = b_left.style.height = container.scrollHeight + "px";
				}
			} else {
				b_top.style.width = 0;
				b_top.style.height = 0;
				b_top.style.transform = b_bottom.style.transform =
					b_left.style.transform = b_right.style.transform = "none";
				b_top.style.right = b_bottom.style.right =
					b_left.style.right = b_right.style.right =
					b_top.style.bottom = b_bottom.style.bottom =
					b_left.style.bottom = b_right.style.bottom = "auto";
				b_top.style.top = b_bottom.style.top =
					b_left.style.top = b_right.style.top =
					b_top.style.left = b_bottom.style.left =
					b_left.style.left = b_right.style.left = "0";
				b_left.style.width = 0;
				b_left.style.height = 0;
				b_bottom.style.width = wstr;
				b_right.style.width = (container.getBoundingClientRect().width - truewidth) + "px";
				b_right.style.left = wstr;
				b_bottom.style.height = (container.getBoundingClientRect().height - trueheight) + "px";
				b_bottom.style.top = hstr;
				b_right.style.height = container.getBoundingClientRect().height + "px";
				if (container.scrollWidth > container.getBoundingClientRect().width + 1) {
					b_right.style.width = (container.scrollWidth - truewidth) + "px";
				}
				if (container.scrollHeight > container.getBoundingClientRect().height + 1) {
					b_bottom.style.height = (container.scrollHeight - trueheight) + "px";
					b_right.style.height = container.scrollHeight + "px";
				}
				fore.style.left = fore.style.top = 0;
			}
			this.changeTileDisplay(col, row);
			this.refreshImage();
		},
		/**
		 * 设置磁贴表行数。
		 * @param {number} row - 行数
		 */
		setRow: function (row) {
			this.setSize(currentSize.column, row);
		},
		/**
		 * 设置磁贴表列数。
		 * @param {number} col - 列数
		 */
		setColumn: function (col) {
			this.setSize(col, currentSize.row);
		},
		/**
		 * 获取当前磁贴表尺寸。
		 * @returns {{row: number, column: number}} 尺寸对象
		 */
		getSize: function () { return currentSize; },
		/**
		 * 获取当前行数。
		 * @returns {number}
		 */
		getRow: function () { return currentSize.row; },
		/**
		 * 获取当前列数。
		 * @returns {number}
		 */
		getColumn: function () { return currentSize.column; },
		/**
		 * 创建一个新的磁贴 DOM 节点。私有方法。
		 * @returns {HTMLDivElement} 磁贴元素
		 * @private
		 */
		getTileNode: function () {
			var page = this;
			var node = document.createElement("div");
			node.className = "tile medium";
			var changer = document.createElement("div");
			changer.classList.add("background-changer");
			node.appendChild(changer);
			var changeTimer = null;
			var newBackImg = "";
			var elderBackImg = "";
			node.ext = {
				changeBackgroundImageUrl: function (url) {
					try {
						if (changeTimer) clearTimeout(changeTimer);
						changeTimer = null;
						newBackImg = "url('{0}')".replace("{0}", url);
						if (!url || !url.length) newBackImg = "";
						elderBackImg = node.style.backgroundImage;
						changer.style.transition = "none";
						if (!self.enableTileTranslateFromBottom)
							changer.style.opacity = 0;
						else changer.style.opacity = 1;
						setTimeout(function () {
							changer.style.display = "";
							changer.style.backgroundImage = newBackImg;
							changer.style.transition = "";
							changer.style.opacity = 1;
							changeTimer = setTimeout(function () {
								try {
									node.style.backgroundImage = newBackImg;
									changer.style.transition = "none";
									changer.style.opacity = 0;
									changer.style.display = "none";
									setTimeout(function () {
										try { changer.style.transition = ""; } catch (e) { }
									}, 0);
								} catch (e) { }
							}, 500);
						}, 0);
						if (self.enableTileTranslateFromBottom) {
							Animation.runAsync(
								changer,
								"slideFromBottom",
								500
							);
						} 
					} catch (e) {
						try {
							changer.style.backgroundImage = newBackImg;
						} catch (e) {}
					}
				}
			};
			//node.style.backgroundImage = "url('ms-appx:///images/blank.png')";
			//node.style.backgroundImage = "url('ms-appx:///Assets/MediumTile.png')";
			var self = this;
			if (!page._tileMenu) {
				var menuElement = document.createElement("div");
				document.body.appendChild(menuElement);
				page._tileMenu = new WinJS.UI.Menu(menuElement);
				page._tileMenuCommands = [];
				var sizes = [
					{ id: "medium", label: res.getString("TileTable.Tile.Medium").value, icon: "" },
					{ id: "wide", label: res.getString("TileTable.Tile.Wide").value, icon: "" },
					{ id: "large", label: res.getString("TileTable.Tile.Large").value, icon: "" }
				];
				for (var i = 0; i < sizes.length; i++) {
					(function (sz) {
						var cmd = new WinJS.UI.MenuCommand(null, "");
						cmd.element.innerHTML = toStaticHTML("");
						cmd.element.style.textAlign = "left";
						var iconspan = document.createElement("span");
						iconspan.style.width = "1em";
						iconspan.style.marginRight = "10px";
						iconspan.textContent = sz.icon;
						iconspan.style.textAlign = "left";
						var titlespan = document.createElement("span");
						titlespan.textContent = sz.label;
						cmd.element.appendChild(iconspan);
						cmd.element.appendChild(titlespan);
						cmd._sz = sz.id;
						cmd.onclick = function () {
							page.setTileSize(page._menuTileX, page._menuTileY, sz.id);
						};
						page._tileMenuCommands.push(cmd);
					})(sizes[i]);
				}
				page._tileMenu.commands = page._tileMenuCommands;
			}
			node.addEventListener("contextmenu", function (e) {
				e.preventDefault();
				if (self.getShowOnly()) return;
				if (self.getDisableContextMenu()) return;
				var tiles = document.getElementById("tiletable-fore").querySelectorAll(".tile");
				var index = Array.prototype.indexOf.call(tiles, node);
				var row = page.tileDatas.length;
				var col = page.tileDatas[0].length;
				page._menuTileX = index % col;
				page._menuTileY = Math.floor(index / col);
				for (var i = 0; i < page._tileMenuCommands.length; i++) {
					var cmd = page._tileMenuCommands[i];
					var sz = cmd._sz;
					var disabled = false;
					if (!page.isWin10Mode) {
						if ((page._menuTileX % 2 === 1) && (sz === "wide" || sz === "large"))
							disabled = true;
					}
					if (page._menuTileX === col - 1 && (sz === "wide" || sz === "large")) disabled = true;
					if (page._menuTileY === row - 1 && sz === "large") disabled = true;
					cmd.disabled = disabled;
				}
				var anchor = document.createElement("div");
				anchor.style.position = "absolute";
				anchor.style.left = e.clientX + "px";
				anchor.style.top = e.clientY + "px";
				anchor.style.width = "1px";
				anchor.style.height = "1px";
				document.body.appendChild(anchor);
				page._tileMenu.anchor = anchor;
				page._tileMenu.show();
				page._tileMenu.addEventListener("onafterhide", function cleanup() {
					if (anchor.parentNode) anchor.parentNode.removeChild(anchor);
					page._tileMenu.removeEventListener("onafterhide", cleanup);
				});
			});
			return node;
		},
		/**
		 * 设置磁贴元素的 CSS 尺寸类。私有方法。
		 * @param {HTMLElement} tile - 磁贴元素
		 * @param {string} size - 尺寸（"medium"|"wide"|"large"）
		 * @private
		 */
		setTileElementSize: function (tile, size) {
			if (tile.classList.contains("medium") && size != "medium") tile.classList.remove("medium");
			if (tile.classList.contains("wide") && size != "wide") tile.classList.remove("wide");
			if (tile.classList.contains("large") && size != "large") tile.classList.remove("large");
			if (!tile.classList.contains(size)) tile.classList.add(size);
		},
		/**
		 * 设置指定位置的磁贴尺寸。
		 * @param {number} x - 列索引
		 * @param {number} y - 行索引
		 * @param {string} size - 尺寸（"medium"|"wide"|"large"）
		 */
		setTileSize: function (x, y, size) {
			var row = this.tileDatas.length;
			if (row === 0) return;
			var col = this.tileDatas[0].length;
			if (y < 0 || y >= row || x < 0 || x >= col) return;
			if (!this.isWin10Mode) {
				if ((x % 2 === 1) && (size === "wide" || size === "large"))
					size = "medium";
			}
			if (x === col - 1 && (size === "wide" || size === "large")) size = "medium";
			if (y === row - 1 && size === "large") size = "medium";
			var oldSize = this.tileDatas[y][x];
			if (oldSize === "wide") {
				if (x + 1 < col) this.tileDatas[y][x + 1] = this.tileDatas[y][x + 1] === void 0 ? "medium" : this.tileDatas[y][x + 1];
			} else if (oldSize === "large") {
				if (x + 1 < col && y + 1 < row) {
					if (this.tileDatas[y][x + 1] === void 0) this.tileDatas[y][x + 1] = "medium";
					if (this.tileDatas[y + 1][x] === void 0) this.tileDatas[y + 1][x] = "medium";
					if (this.tileDatas[y + 1][x + 1] === void 0) this.tileDatas[y + 1][x + 1] = "medium";
				}
			}
			this.tileDatas[y][x] = size;
			switch (size) {
				case "medium": break;
				case "wide":
					if (x + 1 < col) this.tileDatas[y][x + 1] = void 0;
					else this.tileDatas[y][x] = "medium";
					break;
				case "large":
					if (x + 1 < col && y + 1 < row) {
						this.tileDatas[y][x + 1] = void 0;
						this.tileDatas[y + 1][x] = void 0;
						this.tileDatas[y + 1][x + 1] = void 0;
					} else {
						this.tileDatas[y][x] = "medium";
						if (x + 1 < col) this.tileDatas[y][x + 1] = "medium";
						if (y + 1 < row) this.tileDatas[y + 1][x] = "medium";
						if (x + 1 < col && y + 1 < row) this.tileDatas[y + 1][x + 1] = "medium";
					}
					break;
				default:
					this.tileDatas[y][x] = "medium";
					break;
			}
			for (var i = 0; i < row; i++) {
				for (var j = 0; j < col; j++) {
					var ts = this.tileDatas[i][j];
					if (ts === void 0 || ts === "medium") continue;
					if (ts === "wide" && j + 1 >= col) this.tileDatas[i][j] = "medium";
					if (ts === "large" && (i + 1 >= row || j + 1 >= col)) this.tileDatas[i][j] = "medium";
				}
			}
			this.changeTileDisplay(col, row);
		},
		/**
		 * 获取磁贴元素所代表的尺寸。
		 * @param {HTMLElement} tile - 磁贴元素
		 * @returns {string} 尺寸字符串
		 */
		getTileElementSize: function (tile) {
			if (tile.classList.contains("medium")) return "medium";
			if (tile.classList.contains("wide")) return "wide";
			if (tile.classList.contains("large")) return "large";
			return void 0;
		},
		/**
		 * 创建磁贴分割线节点。私有方法
		 * @param {string} type - 类型（"v"|"h"|"b"）
		 * @returns {HTMLDivElement} 分割线元素
		 * @private
		 */
		getTileDivideNode: function (type) {
			var node = document.createElement("div");
			node.classList.add("tdivide");
			node.classList.add(type || "");
			//node.style.backgroundColor = currentBackground;
			return node;
		},
		/**
		 * 更新磁贴显示布局。当无参数时使用当前的尺寸。
		 * @param {number} [col] - 列数
		 * @param {number} [row] - 行数
		 */
		changeTileDisplay: function (col, row) {
			if (typeof row === "undefined" && typeof col === "undefined") {
				col = currentSize.column;
				row = currentSize.row;
			}
			var fore = document.getElementById("tiletable-fore");
			var divides = document.querySelectorAll(".tdivide");
			for (var i = divides.length - 1; i >= 0; i--) {
				var node = divides[i];
				if (node.parentNode) {
					node.parentNode.removeChild(node);
				}
			}
			var tilecount = 0;
			for (var i = 0; i < row; i++) {
				for (var j = 0; j < col; j++) {
					tilecount++;
				}
			}
			var tiles = fore.querySelectorAll(".tile");
			var currentCount = tiles.length;
			var diff = tilecount - currentCount;
			if (diff > 0) {
				for (var k = 0; k < diff; k++) {
					var tile = this.getTileNode();
					fore.appendChild(tile);
				}
			}
			if (diff < 0) {
				for (var k = currentCount - 1; k >= tilecount; k--) {
					fore.removeChild(tiles[k]);
				}
			}
			var tiles = fore.querySelectorAll(".tile");
			for (var i = 0; i < row; i++) {
				for (var j = 0; j < col; j++) {
					try {
						var node = tiles[i * col + j];
						node.setAttribute("position", JSON.stringify({ x: j, y: i }));
						var sz = this.tileDatas[i][j];
						node.style.display = "";
						if (sz == void 0) {
							node.style.display = "none";
							continue;
						}
						this.setTileElementSize(node, sz);
						var isEdgeRight = false;
						var isEdgeBottom = false;
						var tpos = new Position(0, 0);
						var tsz = new Size(0, 0);
						tpos.x = j * TILE_MEDIUM + (j) * TILE_GAP;
						tpos.y = i * TILE_MEDIUM + (i) * TILE_GAP;
						switch (sz) {
							case "medium":
								isEdgeRight = (j === col - 1);
								isEdgeBottom = (i === row - 1);
								tsz.width = TILE_MEDIUM;
								tsz.height = TILE_MEDIUM;
								break;
							case "wide":
								isEdgeRight = (j + 1 === col - 1);
								isEdgeBottom = (i === row - 1);
								tsz.width = TILE_LARGE;
								tsz.height = TILE_MEDIUM;
								break;
							case "large":
								isEdgeRight = (j + 1 === col - 1);
								isEdgeBottom = (i + 1 === row - 1);
								tsz.width = TILE_LARGE;
								tsz.height = TILE_LARGE;
								break;
							default:
								isEdgeRight = false;
								isEdgeBottom = false;
								tsz.width = 0;
								tsz.height = 0;
								break;
						}
						node.style.left = tpos.x + "px";
						node.style.top = tpos.y + "px";
						if (!isEdgeRight) {
							var vdivide = this.getTileDivideNode("v");
							vdivide.style.left = (tpos.x + tsz.width) + "px";
							vdivide.style.top = (tpos.y) + "px";
							vdivide.style.height = tsz.height + "px";
							fore.appendChild(vdivide);
						}
						if (!isEdgeBottom) {
							var hdivide = this.getTileDivideNode("h");
							hdivide.style.left = (tpos.x) + "px";
							hdivide.style.top = (tpos.y + tsz.height) + "px";
							hdivide.style.width = tsz.width + "px";
							fore.appendChild(hdivide);
						}
						if (!isEdgeBottom && !isEdgeRight) {
							var bdivide = this.getTileDivideNode("b");
							bdivide.style.left = (tpos.x + tsz.width) + "px";
							bdivide.style.top = (tpos.y + tsz.height) + "px";
							fore.appendChild(bdivide);
						}
					} catch (e) { }
				}
			}
		},
		/**
		 * 更改背景颜色。
		 * @param {string} colorStr - 颜色字符串（如 "#0078d7"）
		 */
		changeBackgroundColor: function (colorStr) {
			currentBackground = colorStr;
			var page = document.querySelector(".tiletable.page");
			page.style.backgroundColor = colorStr || "#0078d7";
			var fore = document.getElementById("tiletable-fore");
			var divides = fore.querySelectorAll(".tdivide");
			if (!divides) return;
			var stylenode = document.getElementById("shade-custom-background");
			stylenode.textContent = ".tiletable .container .shade, .tiletable .container .tdivide {background-color: " + (colorStr || "#0078d7") + "; opacity: 1;}";
		},
		/**
		 * 检查背景图片是否有效。
		 * @type {boolean}
		 */
		get isImageValid() { return _isvalid; },
		/**
		 * 设置背景图片。
		 * @param {string} img - 图片 URL
		 * @returns {WinJS.Promise<void>}
		 */
		setTilePicture: function (img) {
			var self = this;
			this.srcImage = img;
			_isvalid = false;
			this.enableChangeCallback = false;
			return new WinJS.Promise(function (r, e) {
				var ei = document.getElementById("tiletable-img");
				ei.onload = function (ev) {
					var self = this;
					var oriw = self.naturalWidth;
					var orih = self.naturalHeight;
					var trw = currentSize.column * TILE_MEDIUM + (currentSize.column - 1) * TILE_GAP;
					var trh = currentSize.row * TILE_MEDIUM + (currentSize.row - 1) * TILE_GAP;
					var tar = trw / trh;
					var oar = oriw / orih;
					if (tar > oar) {
						ei.height = trh;
						ei.width = trh * oar;
						ei.dataset.scale = trh / orih;
						ei.dataset.x = (ei.width - trw) * 0.5;
						ei.dataset.y = 0;
					} else if (tar < oar) {
						ei.width = trw;
						ei.height = trw / oar;
						ei.dataset.scale = trw / oriw;
						ei.dataset.x = 0;
						ei.dataset.y = (ei.height - trh) * 0.5;
					} else {
						ei.width = trw;
						ei.height = trh;
						ei.dataset.scale = 1;
						ei.dataset.x = 0;
						ei.dataset.y = 0;
					}
					if (r) r(ev);
				};
				ei.onerror = function (ex) {
					if (e) e(ex);
				};
				ei.src = img;
				var oimg = new Image();
				oimg.onload = function (e) {
					_isvalid = true;
				};
				oimg.onerror = function (e) {
					_isvalid = false;
				}
				oimg = img;
			}).then(function () {
				self.refreshImage();
				self.refreshTiles();
			}).then(function () {
				self.enableChangeCallback = true;
			}, function () {
				self.enableChangeCallback = false;
			});
		},
		// 小数，从 0 开始
		/**
		 * 设置图片缩放比例。
		 * @param {number} scale - 缩放比例（从 0 开始的小数）
		 */
		setImageScale: function (scale) {
			var ei = document.getElementById("tiletable-img");
			var oriW = ei.naturalWidth;
			var oriH = ei.naturalHeight;
			var foreW = currentSize.column * TILE_MEDIUM +
						(currentSize.column - 1) * TILE_GAP;
			var foreH = currentSize.row * TILE_MEDIUM +
						(currentSize.row - 1) * TILE_GAP;
			var minScale = Math.max(
				foreW / oriW,
				foreH / oriH
			);
			scale = Math.max(scale, minScale + 0.0001);
			var newW = oriW * scale;
			var newH = oriH * scale;
			ei.width = newW;
			ei.height = newH;
			ei.dataset.scale = scale;
			var x = parseFloat(ei.dataset.x) || 0;
			var y = parseFloat(ei.dataset.y) || 0;
			var minX = foreW - newW;
			var minY = foreH - newH;
			x = clamp(x, minX, 0);
			y = clamp(y, minY, 0);
			ei.dataset.x = x;
			ei.dataset.y = y;
			var container = document.querySelector(".tiletable.page .container");
			var fore = document.getElementById("tiletable-fore");
			var forerect = fore.getBoundingClientRect();
			ei.style.left = (container.scrollLeft + forerect.left + x) + "px";
			ei.style.top = (container.scrollTop + forerect.top + y) + "px";
			this._fireImageChange();
		},
		// 整数，从 0 开始
		/**
		 * 设置图片偏移量。
		 * @param {number|Position|Object} x - X 轴偏移，或包含 x、y 的 Position 对象
		 * @param {number} [y] - Y 轴偏移
		 */
		setImageOffset: function (x, y) {
			if ((typeof x).indexOf("object") > -1 && x != null && typeof y === "undefined") {
				y = x.y;
				x = x.x;
			} else if (x == null && y === void 0) {
				x = 0;
				y = 0;
			}
			var ei = document.getElementById("tiletable-img");
			var foreW = currentSize.column * TILE_MEDIUM +
						(currentSize.column - 1) * TILE_GAP;
			var foreH = currentSize.row * TILE_MEDIUM +
						(currentSize.row - 1) * TILE_GAP;
			var scale = parseFloat(ei.dataset.scale) || 1;
			var imgW = ei.naturalWidth * scale;
			var imgH = ei.naturalHeight * scale;
			var minX = foreW - imgW;
			var minY = foreH - imgH;
			x = clamp(x, minX, 0);
			y = clamp(y, minY, 0);
			ei.dataset.x = x;
			ei.dataset.y = y;
			var container = document.querySelector(".tiletable.page .container");
			var fore = document.getElementById("tiletable-fore");
			var forerect = fore.getBoundingClientRect();
			ei.style.left = (container.scrollLeft + forerect.left + x) + "px";
			ei.style.top = (container.scrollTop + forerect.top + y) + "px";
			this._fireImageChange();
		},
		/**
		 * 获取当前图片缩放比例。
		 * @returns {number}
		 */
		getImageScale: function () {
			var ei = document.getElementById("tiletable-img");
			return parseFloat(ei.dataset.scale);
		},
		/**
		 * 获取当前图片偏移量。
		 * @returns {Position}
		 */
		getImageOffset: function () {
			var ei = document.getElementById("tiletable-img");
			return new Position(parseFloat(ei.dataset.x), parseFloat(ei.dataset.y));
		},
		/**
		 * 获取当前允许的最小缩放比例
		 * @returns {number}
		 */
		getImageMinScale: function () {
			var ei = document.getElementById("tiletable-img");

			var oriW = ei.naturalWidth;
			var oriH = ei.naturalHeight;

			var foreW = currentSize.column * TILE_MEDIUM +
						(currentSize.column - 1) * TILE_GAP;

			var foreH = currentSize.row * TILE_MEDIUM +
						(currentSize.row - 1) * TILE_GAP;

			return Math.max(
				foreW / oriW,
				foreH / oriH
			);
		},
		/**
		 * 刷新图片显示位置（自动调整以适应容器）。
		 */
		refreshImage: function () {
			try {
				var ei = document.getElementById("tiletable-img");
				if (!ei || !ei.naturalWidth || !ei.naturalHeight) {
					ei.style.display = "none";
					return;
				}
				else ei.style.display = "";
				var oriW = ei.naturalWidth;
				var oriH = ei.naturalHeight;
				var foreW = currentSize.column * TILE_MEDIUM + (currentSize.column - 1) * TILE_GAP;
				var foreH = currentSize.row * TILE_MEDIUM + (currentSize.row - 1) * TILE_GAP;
				var container = document.querySelector(".tiletable.page .container");
				var fore = document.getElementById("tiletable-fore");
				var curScale = parseFloat(ei.dataset.scale) || 1;
				var curW = oriW * curScale;
				var curH = oriH * curScale;
				var minScale = Math.max(foreW / oriW, foreH / oriH);
				if (curW < foreW || curH < foreH || curScale < minScale) {
					curScale = minScale;
					this.setImageScale(minScale);
					curW = oriW * curScale;
					curH = oriH * curScale;
				}
				var offsetX = parseFloat(ei.dataset.x) || 0;
				var offsetY = parseFloat(ei.dataset.y) || 0;
				var extraLeft = -offsetX;             // 左边空位
				var extraTop = -offsetY;              // 上边空位
				var extraRight = foreW - (offsetX + curW);  // 右边空位
				var extraBottom = foreH - (offsetY + curH); // 下边空位
				if (extraLeft > 0 && extraRight > 0) {
					offsetX -= extraLeft;
				} else if (extraLeft > 0) {
					offsetX -= extraLeft;
				} else if (extraRight > 0) {
					offsetX += extraRight;
				}
				if (extraTop > 0 && extraBottom > 0) {
					offsetY -= extraTop;
				} else if (extraTop > 0) {
					offsetY -= extraTop;
				} else if (extraBottom > 0) {
					offsetY += extraBottom;
				}
				this.setImageOffset(offsetX, offsetY);
			} catch (e) { }
		},
		/**
		 * 刷新所有磁贴的背景图片。
		 * @returns {WinJS.Promise<void>}
		 */
		refreshTiles: function () {
			var fore = document.getElementById("tiletable-fore");
			var tiles = fore.querySelectorAll(".tile");
			var self = this;
			var img = new Image();
			var dispose = function () {
				try {
					img.removeNode (true);
					img = null;
				} catch (e) {}
			};
			//if (!this.tileImages || this.tileImages.length == 0) return new WinJS.Promise(function (c) { if (c) c(); });
			return new WinJS.Promise(function (comp) {
				try {
					img.onload = function (e) {
						for (var i = 0; i < tiles.length; i++) {
							//tiles[i].style.backgroundImage = "";
							tiles[i].ext.changeBackgroundImageUrl("");
						}
						try {
							dispose();
							comp();
						} catch (e) { comp(); }
					};
					img.onerror = function (e) {
						try {
							var row = currentSize.row;
							var col = currentSize.column;
							var delay = 1000 / (row * col);
							if (isNaN(delay) || delay < 5) delay = 5;
							if (delay > 100) delay = 100;
							var cnt = 0;
							for (var i = 0; i < row; i++) {
								for (var j = 0; j < col; j++) {
									var node = tiles[i * col + j];
									node.setAttribute("position", JSON.stringify({ x: j, y: i }));
									var sz = self.tileDatas[i][j];
									var iu = self.tileImages[i][j][sz];
									try {
										iu = iu.url;
									} catch (e) { }
									if (!iu) iu = self.tileImages[i][j][sz];
									var uistr = "";
									if ((iu || "").length > 0) {
										uistr = "url('" + + "')";
									}
									//node.style.backgroundImage = uistr;
									setTimeout(function (node, iu) {
										node.ext.changeBackgroundImageUrl(iu);
									}, cnt * delay, node, iu);
									cnt++;
								}
							}
						} catch (e) { }
						try {
							dispose();
							comp();
						} catch (e) { comp(); }
					};
					img.src = self.srcImage
				} catch (e) { comp(); }
			}, function () {
				dispose();
			});
		},
		/**
		 * 批量设置磁贴图像。
		 * @param {Array<Array<Object>>} matrix - 二维矩阵，每个元素为图像信息对象
		 * @returns {WinJS.Promise<void>}
		 */
		setTilesImages: function (matrix) {
			this.tileImages = matrix;
			return this.refreshTiles();
		},
		// 图片移动、缩放事件
		/**
		 * 图片变更事件处理器数组。
		 * @type {Array<Function>}
		 * @private
		 */
		_imageChangeHandlers: [],
		/**
		 * 添加图片变更事件监听器。
		 * @param {function(Object):void} handler - 事件处理函数
		 */
		addImageChangeListener: function (handler) {
			if (typeof handler === "function") {
				this._imageChangeHandlers.push(handler);
			}
		},
		/**
		 * 移除图片变更事件监听器。
		 * @param {function} handler - 事件处理函数
		 */
		removeImageChangeListener: function (handler) {
			var index = this._imageChangeHandlers.indexOf(handler);
			if (index >= 0) this._imageChangeHandlers.splice(index, 1);
		},
		/**
		 * 图片变更事件处理函数。
		 * @type {function}
		 */
		get onimagechange() { return this._onimagechange; },
		/**
		 * 图片变更事件处理函数。
		 * @type {function}
		 */
		set onimagechange(handler) { this._onimagechange = handler; },
		/**
		 * 触发图片变更事件。
		 * @private
		 */
		_fireImageChange: function () {
			if (!this.enableChangeCallback) return;
			var ei = document.getElementById("tiletable-img");
			if (!ei) return;
			var offsetX = parseFloat(ei.dataset.x) || 0;
			var offsetY = parseFloat(ei.dataset.y) || 0;
			var scale = parseFloat(ei.dataset.scale) || 1;
			var detail = { offset: new Position(offsetX, offsetY), scale: scale };
			if (typeof this._onimagechange === "function") this._onimagechange(detail);
			this._imageChangeHandlers.forEach(function (h) { h(detail); });
		},
		// 初始化图片事件
		/**
		 * 初始化图片交互事件（拖拽、滚轮缩放、触摸缩放）。私有方法。
		 * @private
		 */
		initImageInteraction: function () {
			var page = this;
			var ei = document.getElementById("tiletable-img");
			var container = document.querySelector(".tiletable.page .container");
			if (!ei) return;

			var dragging = false;
			var startX = 0;
			var startY = 0;
			var startOffset;

			var self = this;

			container.addEventListener("mousedown", function (e) {
				if (e.button !== 0) return;
				if (self.getShowOnly()) return;
				dragging = true;
				container.classList.add("moving");
				startX = e.clientX;
				startY = e.clientY;
				startOffset = page.getImageOffset();
				e.preventDefault();
			});

			window.addEventListener("mousemove", function (e) {
				if (!dragging) return;
				if (self.getShowOnly()) return;
				var dx = e.clientX - startX;
				var dy = e.clientY - startY;
				page.setImageOffset(
					startOffset.x + dx,
					startOffset.y + dy
				);
			});

			window.addEventListener("mouseup", function () {
				if (dragging) {
					dragging = false;
					container.classList.remove("moving");
				}
				if (self.getShowOnly()) return;
			});

			var transitionTimer = null;
			function applyTransition() {
				if (transitionTimer) clearTimeout(transitionTimer);
				transitionTimer = null;
				ei.style.transition = "all 0.1s linear";
				transitionTimer = setTimeout(function () {
					ei.style.transition = "";
				}, 100);
			}
			function removeTransition() {
				if (transitionTimer) clearTimeout(transitionTimer);
				transitionTimer = null;
				ei.style.transition = "";
			}

			container.addEventListener("wheel", function (e) {
				if (!e.ctrlKey) return;
				e.preventDefault();
				if (self.getShowOnly()) return;
				applyTransition();
				//var delta = e.deltaY > 0 ? -0.05 : 0.05;
				//var oldScale = page.getImageScale();
				//var newScale = oldScale + delta;
				var factor = e.deltaY > 0 ? 0.95 : 1.05;
				var oldScale = page.getImageScale();
				var newScale = oldScale * factor;
				var minScale = page.getImageMinScale();
				if (newScale < minScale) newScale = minScale;

				var rect = ei.getBoundingClientRect();
				var cx = e.clientX - rect.left;
				var cy = e.clientY - rect.top;
				var ratio = newScale / oldScale;
				var offset = page.getImageOffset();
				page.setImageScale(newScale);
				page.setImageOffset(
					offset.x - cx * (ratio - 1),
					offset.y - cy * (ratio - 1)
				);
			});

			var pointers = [];
			var lastDistance = null;

			container.addEventListener("pointerdown", function (e) {
				if (self.getShowOnly()) return;
				container.setPointerCapture(e.pointerId);
				pointers.push(e);
				container.classList.add("moving");
			});

			container.addEventListener("pointermove", function (e) {
				if (self.getShowOnly()) return;
				for (var i = 0; i < pointers.length; i++) {
					if (pointers[i].pointerId === e.pointerId)
						pointers[i] = e;
				}

				if (pointers.length === 1) {
					var dx = e.movementX;
					var dy = e.movementY;
					var offset = page.getImageOffset();
					page.setImageOffset(
						offset.x + dx,
						offset.y + dy
					);
				}

				if (pointers.length === 2) {
					applyTransition();

					var dx = pointers[0].clientX - pointers[1].clientX;
					var dy = pointers[0].clientY - pointers[1].clientY;
					var dist = Math.sqrt(dx * dx + dy * dy);
					if (!lastDistance) {
						lastDistance = dist;
						return;
					}
					//var delta = (dist - lastDistance) / 200;
					//var oldScale = page.getImageScale();
					//var newScale = oldScale + delta;
					var scaleFactor = dist / lastDistance;
					var oldScale = page.getImageScale();
					var newScale = oldScale * scaleFactor;
					var minScale = page.getImageMinScale();
					if (newScale < minScale) newScale = minScale;

					var centerX = (pointers[0].clientX + pointers[1].clientX) / 2;
					var centerY = (pointers[0].clientY + pointers[1].clientY) / 2;
					var rect = ei.getBoundingClientRect();
					var cx = centerX - rect.left;
					var cy = centerY - rect.top;
					var ratio = newScale / oldScale;
					var offset = page.getImageOffset();
					page.setImageScale(newScale);
					page.setImageOffset(
						offset.x - cx * (ratio - 1),
						offset.y - cy * (ratio - 1)
					);
					lastDistance = dist;
				}
			});

			container.addEventListener("pointerup", function (e) {
				if (self.getShowOnly()) return;
				container.releasePointerCapture(e.pointerId);
				pointers = pointers.filter(function (p) {
					return p.pointerId !== e.pointerId;
				});
				if (pointers.length === 0) {
					container.classList.remove("moving");
				}
				lastDistance = null;
			});

			container.addEventListener("pointercancel", function (e) {
				if (self.getShowOnly()) return;
				container.releasePointerCapture(e.pointerId);
				pointers = [];
				container.classList.remove("moving");
				lastDistance = null;
			});
		},
		/**
		 * 重置图片缩放和偏移到默认值。
		 */
		resetOffsetAndScale: function () {
			var ei = document.getElementById("tiletable-img");
			if (!ei || !ei.naturalWidth || !ei.naturalHeight) return;
			var foreW = currentSize.column * TILE_MEDIUM + (currentSize.column - 1) * TILE_GAP;
			var foreH = currentSize.row * TILE_MEDIUM + (currentSize.row - 1) * TILE_GAP;
			var minScale = Math.max(foreW / ei.naturalWidth, foreH / ei.naturalHeight);
			this.setImageScale(minScale);
			var imgW = ei.naturalWidth * minScale;
			var imgH = ei.naturalHeight * minScale;
			var offsetX = (foreW - imgW) / 2;
			var offsetY = (foreH - imgH) / 2;
			this.setImageOffset(offsetX, offsetY);
		},
		/**
		 * 获取最终数据（磁贴布局及图片信息）。实际上并没有使用。
		 * @returns {ImageTilesInfo}
		 */
		getFinalData: function () {
			var ret = new ImageTilesInfo();
			ret.startOffset = this.getImageOffset();
			ret.imageScale = this.getImageScale();
			ret.size = currentSize;
			for (var i = 0; i < this.tileDatas.length; i++) {
				for (var j = 0; j < this.tileDatas[i].length; j++) {
					var tsz = this.tileDatas[i][j];
					switch (tsz || "none") {
						case "medium":
						case "wide":
						case "large":
							break;
						default: continue;
					}
					var ti = new TileInfo();
					ti.position = new Position(j, i);
					ti.size = tsz;
					ret.tiles.push(ti);
				}
			}
			return ret;
		},
		/**
		 * 从数据恢复磁贴表状态。实际上并没有使用。
		 * @param {ImageTilesInfo} data - 图片磁贴信息
		 */
		restoreFromData: function (data) {
			if (!data) return;
			var page = this;
			var col = data.size && data.size.column ? data.size.column : 1;
			var row = data.size && data.size.row ? data.size.row : 1;
			page.setSize(col, row);
			for (var i = 0; i < data.tiles.length; i++) {
				var t = data.tiles[i];
				var x = t.position.x;
				var y = t.position.y;
				var size = t.size;
				page.setTileSize(x, y, size);
			}
			if (data.imageScale !== undefined) {
				page.setImageScale(data.imageScale);
			}
			if (data.startOffset) {
				page.setImageOffset(
					parseFloat(data.startOffset.x),
					parseFloat(data.startOffset.y)
				);
			}
			page.changeTileDisplay();
			page.refreshImage();
		},
		/**
		 * 设置是否居中显示。
		 * @param {boolean} bValue - true 为居中，false 为左上对齐
		 */
		setCenterDisplay: function (bValue) {
			centerShow = bValue;
		},
		/**
		 * 获取是否居中显示。
		 * @returns {boolean}
		 */
		isCenterDisplay: function () { return centerShow; },
		/**
		 * 设置单个磁贴的背景图像。
		 * @param {number} x - 列索引
		 * @param {number} y - 行索引
		 * @param {string} imgurl - 图像 URL
		 */
		setTileImage: function (x, y, imgurl) {
			var row = this.tileDatas.length;
			if (row === 0) return;
			var col = this.tileDatas[0].length;
			if (y < 0 || y >= row || x < 0 || x >= col) return;
			var size = this.tileDatas[y][x];
			if (!size) return;
			if (!this.tileImages) this.tileImages = [];
			if (!this.tileImages[y]) this.tileImages[y] = [];
			if (!this.tileImages[y][x]) this.tileImages[y][x] = {};
			this.tileImages[y][x][size] = imgurl || "";
			var fore = document.getElementById("tiletable-fore");
			if (!fore) return;
			var tiles = fore.querySelectorAll(".tile");
			var index = y * col + x;
			var node = tiles[index];
			if (!node) return;
			node.ext.changeBackgroundImageUrl(imgurl);
			//node.style.backgroundImage = imgurl ? ("url('" + imgurl + "')") : "";
		},
		/**
		 * 获取磁贴表的显示宽度。
		 * @returns {number} 像素宽度
		 */
		getForeWidth: function () {
			if (!currentSize.column || currentSize.column <= 0) return 0;
			return TILE_MEDIUM * currentSize.column +
				   TILE_GAP * (currentSize.column - 1);
		},
		/**
		 * 获取磁贴表的显示高度。
		 * @returns {number} 像素高度
		 */
		getForeHeight: function () {
			if (!currentSize.row || currentSize.row <= 0) return 0;
			return TILE_MEDIUM * currentSize.row +
				   TILE_GAP * (currentSize.row - 1);
		},
		/**
		 * 设置是否显示滚动条。
		 * @param {boolean} value
		 */
		setShowScroll: function (value) {
			var container = document.getElementById("tiletable-container");
			container.style.overflow = value ? "" : "hidden";
		},
		/**
		 * 获取是否显示滚动条。
		 * @returns {boolean}
		 */
		getShowScroll: function () {
			try {
				var container = document.getElementById("tiletable-container");
				return container.style.overflow !== "hidden";
			} catch (e) {
				return true;
			}
		},
		/**
		 * 设置是否禁用右键上下文菜单。
		 * @param {boolean} value
		 */
		setDisableContextMenu: function (value) { this._disableContextMenu = value; },
		/**
		 * 获取是否禁用右键上下文菜单。
		 * @returns {boolean}
		 */
		getDisableContextMenu: function () { return this._disableContextMenu; },
		/**
		 * 设置是否隐藏磁贴边框。
		 * @param {boolean} value
		 */
		setHideBorder: function (value) {
			var fore = document.getElementById("tiletable-fore");
			if (fore.classList.contains("noborder")) fore.classList.remove("noborder");
			if (value) fore.classList.add("noborder");
		},
		/**
		 * 获取是否隐藏磁贴边框。
		 * @returns {boolean}
		 */
		getHideBorder: function () {
			var fore = document.getElementById("tiletable-fore");
			return fore.classList.contains("noborder");
		},
		/**
		 * 设置边框是否紧贴磁贴边缘。
		 * @param {boolean} value
		 */
		setWeltBorder: function (value) {
			var fore = document.getElementById("tiletable-fore");
			if (fore.classList.contains("weltborder")) fore.classList.remove("weltborder");
			if (value) fore.classList.add("weltborder");
		},
		/**
		 * 获取边框是否紧贴磁贴边缘。
		 * @returns {boolean}
		 */
		getWeltBorder: function () {
			var fore = document.getElementById("tiletable-fore");
			return fore.classList.contains("weltborder");
		},
		/**
		 * 设置是否为仅查看模式（禁止用户编辑）。
		 * @param {boolean} value
		 */
		setShowOnly: function (value) { this._showOnly = value; },
		/**
		 * 获取是否为仅查看模式。
		 * @returns {boolean}
		 */
		getShowOnly: function () { return this._showOnly; },
		/**
		 * 直接设置磁贴尺寸矩阵。
		 * @param {Array<Array<string>>} matrix - 尺寸矩阵
		 */
		setTilesSize: function (matrix) {
			this.tileDatas = matrix;
			this.changeTileDisplay();
		},
		getScrollWidth: function () {
			var container = document.querySelector(".tiletable.page .container");
			return container.scrollWidth;
		},
		getScrollHeight: function () {
			var container = document.querySelector(".tiletable.page .container");
			return container.scrollHeight;
		},
		// 每当用户导航至该页面时都要调用此函数。它
		// 使用应用程序的数据填充页面元素。
		ready: function (element, options) {
			// TODO: 在此处初始化页面。
			var page = this;
			window.tileTableComponent = page;
			this.setSize(1, 1);
			this.initImageInteraction();
			var container = document.querySelector(".tiletable.page .container");
			var resizeEvent = DomEvent.Utils.debounce(function () {
				var offset = page.getImageOffset(); // 保存当前位置
				page.setSize(currentSize.column, currentSize.row);
				page.setImageOffset(offset.x, offset.y);
			}, 200)
			this.setCenterDisplay = function (bValue) {
				centerShow = bValue;
				resizeEvent();
			};
			DomEvent.Monitor.observe(container, DomEvent.Types.resize, resizeEvent);
			resizeEvent();
		},

		unload: function () {
			// TODO: 响应导航到其他页。
		},

		updateLayout: function (element) {
			/// <param name="element" domElement="true" />

			// TODO: 响应布局的更改。
		}
	});
})(this);
