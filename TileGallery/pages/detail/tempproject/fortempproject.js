// 有关“页面控制”模板的简介，请参阅以下文档:
// http://go.microsoft.com/fwlink/?LinkId=232511
/// <reference path="//Microsoft.WinJS.2.0/js/base.js" />
/// <reference path="//Microsoft.WinJS.2.0/js/ui.js" />
/// <reference path="/pages/tiletable/tiletable.js" />
/// <reference path="/pages/manager/manager.js" />
/// <reference path="/js/project.js" />
/// <reference path="/js/data.js" />
/// <reference path="/js/handler.js" />
/// <reference path="/js/promise.js" />
/// <reference path="/js/color.js" />
/// <reference path="/pages/detail/detail.js" />
(function (global) {
	global.ManagerParent = parent.ManagerParent;
})(this);
(function () {
	"use strict";
	/** @type {Windows} */
	var wrt = Windows;
	/** @type {WinJS} */
	var wjs = WinJS;
	/** @type {Gallery} */
	var g = Gallery;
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
	var showLoading = ManagerParent.Loading.show;
	var hideLoading = ManagerParent.Loading.hide;
	var setLoadingText = ManagerParent.Loading.setText;
	var showTip = ManagerParent.Tip.show;
	var hideTip = ManagerParent.Tip.hide;
	var hideLoadingAndShowError = ManagerParent.hideLoadingAndShowError;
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
		var btnback = document.querySelector(".back-button");
		var arr = flattenTileMatrix(tileMatrix);
		return new Promise(function (pc, e, p) {
			var totalCount = 0;
			arr.forEach(function (item) { if (item) totalCount++; });
			var nowCount = 0;
			forEachAsync(arr, function (item, index) {
				/** @type {Windows.UI.StartScreen.SecondaryTile} item */
				if (item === void 0 || item === null) return Promise.as();
				else return new Promise(function (c) {
					nowCount++;
					if (wrt.UI.StartScreen.SecondaryTile.exists(item.tileId)) {
						if (c) c();
						return;
					}
					var rect = btnback.getBoundingClientRect();
					item.requestCreateForSelectionAsync({
						x: rect.left,
						y: rect.top,
						width: rect.width,
						height: rect.height
					}, Windows.UI.Popups.Placement.below).done(function (isSucceeded) {
						if (c) c();
						if (p) p({ curr: nowCount, total: totalCount, ispin: isSucceeded });
					}, function (ex) {
						if (c) c();
						if (p) p({ curr: nowCount, total: totalCount, ispin: false, ex: ex });
					});
				}).then(function () { return Promise.delay(500); });
			}).done(pc, e);
		});
	}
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
     * 根据文件路径获取可用的 URL，用于 <img> 显示。
     * @param {string} path 文件路径
     * @param {boolean} [reuse] 是否复用已经生成的 URL，默认 false
     * @returns {WinJS.Promise} 返回 Promise，resolve(url)
     */
	function getUrlFromFilePath(path, reuse) {
		reuse = !!reuse;
		// 内部缓存
		var _cache = getUrlFromFilePath._cache || (getUrlFromFilePath._cache = {});
		return new WinJS.Promise(function (complete, error) {
			if (!path || typeof path !== "string") {
				error(new Error("Invalid path"));
				return;
			}
			if (reuse && _cache[path]) {
				complete(_cache[path]);
				return;
			}
			try {
				Windows.Storage.StorageFile.getFileFromPathAsync(path)
                    .done(function (file) {
                    	file.openAsync(Windows.Storage.FileAccessMode.read)
                            .done(function (stream) {
                            	try {
                            		var url = URL.createObjectURL(stream, { oneTimeOnly: !reuse });
                            		if (reuse) {
                            			_cache[path] = url;
                            		}
                            		complete(url);
                            	} catch (ex) {
                            		error(ex);
                            	}
                            }, function (err) {
                            	error(err);
                            });
                    }, function (err) {
                    	error(err);
                    });
			} catch (ex) {
				error(ex);
			}
		});
	}
	/**
     * 移除指定文件路径对应的 Blob URL，并释放内存
     * @param {string} path 文件路径
     */
	function removeUrlForPath(path) {
		var _cache = getUrlFromFilePath._cache;
		if (!_cache) return; // 没有缓存

		var url = _cache[path];
		if (url) {
			try {
				URL.revokeObjectURL(url); // 释放 Blob
			} catch (ex) {
				console.warn("revokeObjectURL failed for", path, ex);
			}
			delete _cache[path]; // 从缓存中移除
		}
	}
	/**
     * 清空所有缓存的 Blob URL
     */
	function removeAllCachedUrls() {
		var _cache = getUrlFromFilePath._cache;
		if (!_cache) return;

		for (var path in _cache) {
			if (_cache.hasOwnProperty(path)) {
				try {
					URL.revokeObjectURL(_cache[path]);
				} catch (ex) { }
			}
		}
		getUrlFromFilePath._cache = {}; // 重置缓存
	}
	function getCachedUrlsLength() {
		var _cache = getUrlFromFilePath._cache;
		if (!_cache) return 0; // 没有缓存
		return Object.keys(_cache).length;
	}
	WinJS.UI.Pages.define("/pages/detail/tempproject/fortempproject.html", {
		// 每当用户导航至该页面时都要调用此函数。它
		// 使用应用程序的数据填充页面元素。
		projectId: null,
		ready: function (element, options) {
			// TODO: 在此处初始化页面。
			WinJS.Resources.processAll();
			DetailPageRegister.register(this);
			var flyout = document.querySelector(".win-settingsflyout");
			flyout.winControl.onbeforehide = function (e) {
				e.preventDefault();
				e.stopPropagation();
				DetailPageRegister.hide();
				return false;
			};
			//flyout.winControl.show();
		},
		detailReady: function (options) {
			this.projectId = options.id;
			if (!options || !options.id) return;
			var detailId = document.getElementById("detail-id");
			var projectType = document.getElementById("detail-type");
			var tileTableFrame = document.getElementById("detail-preview");
			var tileTableFrameWide = document.getElementById("detail-preview-wide");
			var tileTableFrameLarge = document.getElementById("detail-preview-large");
			var projectAction = document.getElementById("detail-action");
			var projectAffectProject = document.getElementById("detail-action-editproj");
			var commandEditProject = document.getElementById("detail-editproject");
			var commandDeleteProject = document.getElementById("detail-delproject");
			commandEditProject.disabled = commandDeleteProject.disabled = true;
			var tileTableSrc = "/pages/tiletable/tiletable.html";
			var tileTable = null;
			var previewChangeSwitch = document.getElementById("detail-previewchange");
			previewChangeSwitch.backButton = previewChangeSwitch.querySelector(".back");
			previewChangeSwitch.pageShow = previewChangeSwitch.querySelector(".showpage");
			previewChangeSwitch.forwardButton = previewChangeSwitch.querySelector(".forward");
			var tileTableWide = null;
			var tileTableLarge = null;
			WinJS.Promise.join([
				new Promise(function (c) {
					tileTableFrame.onload = function () {
						var tiletable = this.contentWindow.tileTableComponent;
						this.contentDocument.body.style.backgroundColor = "transparent";
						this.tileTable = tiletable;
						tiletable.setCenterDisplay(false);
						tiletable.changeBackgroundColor('rgba(255, 255, 255, 0.75)');
						tiletable.setShowOnly(true);
						tiletable.setHideBorder(true);
						tiletable.setShowScroll(false);
						tiletable.setDisableContextMenu(true);
						if (c) c();
					};
					tileTableFrame.src = tileTableSrc;
				}),
				new Promise(function (c) {
					tileTableFrameWide.onload = function () {
						var tiletable = this.contentWindow.tileTableComponent;
						this.contentDocument.body.style.backgroundColor = "transparent";
						this.tileTable = tiletable;
						tiletable.setCenterDisplay(false);
						tiletable.changeBackgroundColor('white');
						tiletable.setShowOnly(true);
						tiletable.setHideBorder(true);
						tiletable.setShowScroll(false);
						tiletable.setDisableContextMenu(true);
						tiletable.setSize(2, 1);
						tiletable.setTileSize(0, 0, 'wide');
						this.width = tiletable.getForeWidth();
						this.height = tiletable.getForeHeight();
						if (c) c();
					};
					tileTableFrameWide.src = tileTableSrc;
				}),
				new Promise(function (c) {
					tileTableFrameLarge.onload = function () {
						var tiletable = this.contentWindow.tileTableComponent;
						this.contentDocument.body.style.backgroundColor = "transparent";
						this.tileTable = tiletable;
						tiletable.setCenterDisplay(false);
						tiletable.changeBackgroundColor('white');
						tiletable.setShowOnly(true);
						tiletable.setHideBorder(true);
						tiletable.setShowScroll(false);
						tiletable.setDisableContextMenu(true);
						tiletable.setSize(2, 2);
						tiletable.setTileSize(0, 0, 'large');
						this.width = tiletable.getForeWidth();
						this.height = tiletable.getForeHeight();
						if (c) c();
					};
					tileTableFrameLarge.src = tileTableSrc;
				})
			]).then(function (tileTable) {
				return Gallery.TempProjectManager.open(options.id);
			}).then(function (proj) {
				detailId.textContent = "{0} ({1})".format (proj.id, new Date(parseInt(proj.id)).toLocaleString());
				detailId.title = new Date(parseInt(proj.id)).toLocaleString();
				tileTable = tileTableFrame.contentWindow.tileTableComponent;
				tileTableWide = tileTableFrameWide.contentWindow.tileTableComponent;
				tileTableLarge = tileTableFrameLarge.contentWindow.tileTableComponent;
				commandEditProject.disabled = commandDeleteProject.disabled = false;
				commandDeleteProject.onclick = function () {
					var askdlg = new wrt.UI.Popups.MessageDialog(
						sres ("Manager.Ask.TempProject.Delete").format(
							proj.id,
							new Date(parseInt(proj.id)).toLocaleString()
						),
						sres ("Manager.Ask.TempProject.Delete.Title")
					);
					askdlg.commands.append(new wrt.UI.Popups.UICommand(
						sres ("Manager.Item.OK"), null, "yes"
					));
					askdlg.commands.append(new wrt.UI.Popups.UICommand(
						sres ("Manager.Item.Cancel"), null, "cancel"
					));
					askdlg.cancelCommandIndex = 1;
					askdlg.defaultCommandIndex = 1;
					askdlg.showAsync().then(function (item) {
						if (item.id == "yes") {
							proj.delete().then(ManagerParent.Projects.load, ManagerParent.Projects.load);
							DetailPageRegister.hide();
						}
					});
				};
				switch (proj.datas.type) {
					case Gallery.ProjectType.multiple: {
						projectType.textContent = sres ("Manager.Project.Type.Multiple");
						tileTableFrameWide.style.display = "none";
						tileTableFrameLarge.style.display = "none";
						switch (proj.datas.previousAction) {
							case "new": projectAction.textContent = sres ("Manager.Project.Action.Create"); break;
							case "edit": projectAction.textContent = sres ("Manager.Project.Action.Edit"); break;
						}
						if (typeof proj.datas.projectId !== "undefined") {
							projectAffectProject.textContent = "{0} ({1})".format(
								proj.datas.projectId,
								new Date(parseInt(proj.datas.projectId)).toLocaleString()
							);
						}
						tileTable.setSize(proj.datas.tileColumns, proj.datas.tileRows);
						tileTableFrame.width = tileTable.getForeWidth();
						tileTableFrame.height = tileTable.getForeHeight();
						tileTable.setTilesSize(proj.datas.tileSizeDatas);
						var imglist = proj.datas.imageList || [];
						var index = 0
						if (imglist.length > 0) {
							function switchPreview(i) {
								var imgitem = imglist[i];
								previewChangeSwitch.pageShow.textContent = "{0}/{1}".format(i + 1, imglist.length);
								removeAllCachedUrls();
								return getUrlFromFilePath(imgitem.path).then(function (url) {
									return WinJS.Promise.join([
										tileTable.setTilePicture(url),
										tileTable.setTilesImages(imgitem.tiles)
									])
								}).then(function () {
									tileTable.setImageScale(imgitem.scale);
									tileTable.setImageOffset(imgitem.offset);
									//tileTable.setTilesImages([]);
								}, function (ex) {
									tileTable.setTilePicture(""),
									tileTable.setTilesImages(imgitem.tiles);
									ManagerParent.Tip.show(ex.message || ex, "error");
								});
							}
							switchPreview(index);
							previewChangeSwitch.backButton.onclick = function () {
								if (--index < 0) index = imglist.length - 1;
								switchPreview(index);
							};
							previewChangeSwitch.forwardButton.onclick = function () {
								if (++index >= imglist.length) index = 0;
								switchPreview(index);
							};
						}
						commandEditProject.onclick = function () {
							ManagerParent.Navigation.navigate(
								"/pages/tileset/tileset.html",
								{
									action: "recover",
									id: proj.id
								}
							);
						};
					} break;
					case Gallery.ProjectType.single: {
						projectType.textContent = sres ("Manager.Project.Type.Single");
						tileTableFrameWide.style.display = "";
						tileTableFrameLarge.style.display = "";
						switch (proj.datas.previousAction) {
							case "new": projectAction.textContent = sres("Manager.Project.Action.Create"); break;
							case "edit": projectAction.textContent = sres("Manager.Project.Action.Edit"); break;
						}
						if (typeof proj.datas.projectId !== "undefined") {
							projectAffectProject.textContent = "{0} ({1})".format(
								proj.datas.projectId,
								new Date(parseInt(proj.datas.projectId)).toLocaleString()
							);
						}
						tileTable.setSize(1, 1);
						tileTableFrame.width = tileTable.getForeWidth();
						tileTableFrame.height = tileTable.getForeHeight();
						tileTable.setTilesSize([[g.TileSize.medium]]);
						var imglist = proj.datas.imageList || [];
						var index = 0
						if (imglist.length > 0) {
							function switchPreview(i) {
								var imgitem = imglist[i];
								previewChangeSwitch.pageShow.textContent = "{0}/{1}".format(i + 1, imglist.length);
								removeAllCachedUrls();
								return getUrlFromFilePath(imgitem.path).then(function (url) {
									return WinJS.Promise.join([
										tileTable.setTilePicture(url).then(function () {
											tileTable.setImageScale(imgitem.datas.medium.scale);
											tileTable.setImageOffset(imgitem.datas.medium.offset);
										}),
										tileTableWide.setTilePicture(url).then(function () {
											tileTableWide.setImageScale(imgitem.datas.wide.scale);
											tileTableWide.setImageOffset(imgitem.datas.wide.offset);
										}),
										tileTableLarge.setTilePicture(url).then(function () {
											tileTableLarge.setImageScale(imgitem.datas.large.scale);
											tileTableLarge.setImageOffset(imgitem.datas.large.offset);
										}),
									]);
								}, function (ex) {
									showTip(ex);
									return WinJS.Promise.join([
										tileTable.setTilesImages (imgitem.datas),
										tileTableWide.setTilesImages(imgitem.datas),
										tileTableLarge.setTilesImages(imgitem.datas),
									]);
								});
							}
							switchPreview(index);
							previewChangeSwitch.backButton.onclick = function () {
								if (--index < 0) index = imglist.length - 1;
								switchPreview(index);
							};
							previewChangeSwitch.forwardButton.onclick = function () {
								if (++index >= imglist.length) index = 0;
								switchPreview(index);
							};
						}
						commandEditProject.onclick = function () {
							ManagerParent.Navigation.navigate(
								"/pages/singletile/singletile.html",
								{
									action: "recover",
									id: proj.id
								}
							);
						};
					} break;
				}
			});
		},
		unload: function () {
			// TODO: 响应导航到其他页。
			DetailPageRegister.hide();
			if (timer) clearTimeout(timer);
			if (timer2) clearTimeout(timer2);
			removeAllCachedUrls();
		},

		updateLayout: function (element) {
			/// <param name="element" domElement="true" />

			// TODO: 响应布局的更改。
		}
	});
})();
