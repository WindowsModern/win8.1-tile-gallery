// 有关“页面控制”模板的简介，请参阅以下文档:
// http://go.microsoft.com/fwlink/?LinkId=232511
/// <reference path="//Microsoft.WinJS.2.0/js/base.js" />
/// <reference path="//Microsoft.WinJS.2.0/js/ui.js" />
/// <reference path="/pages/tiletable/tiletable.js" />
/// <reference path="/js/project.js" />
(function () {
	"use strict";
	var localSettings = Windows.Storage.ApplicationData.current.localSettings;
	var localFolder = Windows.Storage.ApplicationData.current.localFolder;
	var res = WinJS.Resources;
	function pickImagesSupported() {
		var picker = new Windows.Storage.Pickers.FileOpenPicker();
		picker.viewMode = Windows.Storage.Pickers.PickerViewMode.thumbnail;
		picker.suggestedStartLocation = Windows.Storage.Pickers.PickerLocationId.picturesLibrary;
		picker.fileTypeFilter.replaceAll([
			".png",
			".jpg",
			".jpeg",
			".bmp"
		]);
		return picker.pickMultipleFilesAsync();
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
    function ImageItemInfo(swPath) {
    	this.path = swPath || "";
    	Object.defineProperty(this, "name", {
    		get: function () {
    			if (!this.path) return "";
    			var fileName = (this.path || "").split("/").pop().split("\\").pop();
    			return fileName;
    		},
    		enumerable: true
    	});
    	this.datas = {
    		medium: {
    			scale: 0,
    			offset: new Position(0, 0),
    			name: "",
				url: ""
    		},
    		wide: {
    			scale: 0,
    			offset: new Position(0, 0),
    			name: "",
    			url: ""
    		},
    		large: {
    			scale: 0,
    			offset: new Position(0, 0),
    			name: "",
    			url: ""
    		},
    	};
    	var self = this;
    	Object.keys(this.datas).forEach(function (item, index) {
    		Object.defineProperty(self, item + "TileScaleDisplay", {
    			get: function () { return formatScale(self.datas[item].scale); },
    			enumerable: true
    		})
    		Object.defineProperty(self, item + "TileOffsetDisplay", {
    			get: function () { return formatOffset(self.datas[item].offset); },
				enumerable: true
    		});
    	});
    	function formatScale(scale) {
    		if (scale === null || typeof scale === "undefined") return "null";
    		return (scale * 100).toFixed(2) + "%";
    	}
    	function formatOffset(offset) {
    		if (offset === null || typeof offset === "undefined") return "null";
    		return "(" + offset.x.toFixed(2) + ", " + offset.y.toFixed(2) + ")";
    	}
    	this.url = "";
    	/**
		 * 之前的数据，用于编辑时的
		 * @type {ImageItemInfo}
		 */
    	this.elder = null;
    	/**
		 * 判断当前对象是否相对于elder发生了变化（只读）。
		 * 注意：比较了scale、offset.x、offset.y和path，但原代码中有一处笔误（`this.elder.path`应为`this.elderData.path`）。
		 * @type {boolean}
		 * @readonly
		 */
    	Object.defineProperty(this, "isChanged", {
    		get: function () {
    			if (this.elderData == null || typeof this.elderData == "undefined")
    				return true;
    			var ret = this.elder.path != this.path;
    			if (ret) return ret;
    			var keys = Object.keys(this.datas);
    			keys.forEach(function (k) {
    				if (ret) return;
    				ret = this.datas[k].scale != this.elder.datas[k].scale ||
						this.datas[k].offset != this.elder.datas[k].offset;
    			});
    			return ret;
    		},
    		enumerable: true
    	});
    }
    var timer = null;
    function showLoading(text) {
    	if (timer) clearTimeout(timer);
    	var loadingform = document.getElementById("tileset-loadingframe");
    	loadingform.style.display = "";
    	loadingform.style.opacity = 1;
    	if (typeof text !== "undefined" && text !== null) {
    		setLoadingText(text);
    	} else {
    		setLoadingText(WinJS.Resources.getString("TileSet.Status.PleaseWait").value);
    	}
    	timer = setTimeout(function () {
    		setTimeout(hideLoading, 10);
    	}, 600000); // 可能会遇到无法消失的情况。这里设置超过 10 分钟自动消失
    }
    function hideLoading() {
    	try {
    		if (timer) clearTimeout(timer);
    		var loadingform = document.getElementById("tileset-loadingframe");
    		loadingform.style.opacity = 0;
    		timer = setTimeout(function () {
    			loadingform.style.display = "none";
    			timer = null;
    		}, 500);
    	} catch (e) { }
    }
    function setLoadingText(text) {
    	var loadingform = document.getElementById("tileset-loadingframe");
    	loadingform.querySelector(".text").textContent = text;
    }
    var timer2 = null;
    function showTip(text, status, timeout) {
    	if (typeof timeout === "undefined") timeout = 5000;
    	var tipnode = document.getElementById("tileset-tip");
    	if (!tipnode) return;
    	if (timer2) clearTimeout(timer2);
    	timer2 = null;
    	const statusList = [
            "normal",
            "warning",
            "error",
            "info"
    	];
    	statusList.forEach(function (sc) {
    		if (tipnode.classList.contains(sc)) tipnode.classList.remove(sc);
    	});
    	if (statusList.indexOf(status) >= 0) tipnode.classList.add(status);
    	if (!tipnode.classList.contains("show")) tipnode.classList.add("show");
    	tipnode.querySelector(".content").textContent = text;
    	timer2 = setTimeout(function () {
    		timer2 = null;
    		tipnode.classList.remove("show");
    	}, timeout);
    }
    function hideTip() {
    	try {
    		var tipnode = document.getElementById("tileset-tip");
    		if (timer2) clearTimeout(timer2);
    		tipnode.classList.remove("show");
    	} catch (e) { }
    }
    function hideLoadingAndShowError(error, timeout) {
    	hideLoading();
    	showTip(error.message || error, "error", timeout || 5000);
    }
    var previewImage = localSettings.values["previewImage"] || false;
    function triggerChange(el) {
    	if ("createEvent" in document) {
    		// 标准方式和IE10+
    		var evt = document.createEvent("HTMLEvents");
    		evt.initEvent("change", true, true); // type, bubbles, cancelable
    		el.dispatchEvent(evt);
    	} else if ("fireEvent" in el) {
    		// IE <=9
    		el.fireEvent("onchange");
    	}
    }
    function checkImage(srcurl) {
    	var img = new Image();
    	return new Promise(function (c, e) {
    		function cleanup() {
    			img.onload = null;
    			img.onerror = null;
    			try { img.removeNode(true); } catch (e) { }
    		}
    		img.onload = function () {
    			var result = {
    				width: img.width,
    				height: img.height
    			};
    			if (c) c(result);
    			cleanup();
    		};
    		img.onerror = function (ex) {
    			if (e) e(ex);
    			cleanup();
    		};
    		img.src = srcurl;
    		if (img.complete) {
    			img.onload();
    		}
    	});
    }
    function checkImageFromPath(path) {
    	var cacheurl = "";
    	return getUrlFromFilePath(path).then(function (url) {
    		cacheurl = url;
    		return checkImage(url);
    	}).then(function (res) {
    		removeUrlForPath(path);
    		return res;
    	});
    }
    function validateTileGeometry(imgSize, scale, offset, row, column) {

    	if (typeof scale !== "number") return true;
    	if (!offset) return true;

    	var tile = 120;
    	var gap = 8;

    	var gridWidth =
			column * tile +
			(column - 1) * gap;

    	var gridHeight =
			row * tile +
			(row - 1) * gap;

    	var newWidth = imgSize.width * scale;
    	var newHeight = imgSize.height * scale;

    	var ox = offset.x || 0;
    	var oy = offset.y || 0;

    	if (ox > 0 || oy > 0) return false;
    	if (ox < gridWidth - newWidth) return false;
    	if (oy < gridHeight - newHeight) return false;

    	return true;
    }
	/**
	 * 线性检查图片列表（从 path 加载）。
	 * 一旦出现错误立即终止，除非 pfOnInvalid 返回 true。
	 *
	 * @param {WinJS.Binding.List|Array} arrImageItemInfo
	 *        图片信息数组或 Binding.List。
	 *
	 * @param {function(Object, number):(boolean|WinJS.Promise<boolean>)} [pfOnInvalid]
	 *        当图片检查失败时调用。
	 *        参数：
	 *          item  - 当前数组成员
	 *          index - 当前索引
	 *
	 *        返回：
	 *          true  - 忽略该错误，继续检查
	 *          false - 终止检查
	 *
	 * @returns {WinJS.Promise}
	 */
    function checkImageListFromPath(arrImageItemInfo, pfOnInvalid, row, column) {

    	return new WinJS.Promise(function (complete, error, progress) {

    		if (!arrImageItemInfo) {
    			complete();
    			return;
    		}

    		var list = arrImageItemInfo;

    		if (arrImageItemInfo instanceof WinJS.Binding.List) {
    			list = arrImageItemInfo._getArray();
    		}

    		if (!list || list.length === 0) {
    			complete();
    			return;
    		}

    		var total = list.length;
    		var index = 0;

    		function next() {

    			if (index >= total) {
    				complete();
    				return;
    			}

    			var item = list[index];

    			if (!item || !item.path) {
    				index++;
    				next();
    				return;
    			}

    			var currentPath = item.path;

    			if (progress) {
    				progress({
    					currentFile: currentPath,
    					value: index + 1,
    					total: total
    				});
    			}

    			checkImageFromPath(currentPath)
					.then(function (imgSize) {
						// 需要验证 scale / offset
						if (typeof row !== "undefined" && typeof column !== "undefined") {

							var valid = validateTileGeometry(
								imgSize,
								item.scale,
								item.offset,
								row,
								column
							);

							if (!valid) {
								var msg = "{filepath}: {message}"
								.replace("{filepath}", currentPath)
								.replace("{message}", WinJS.Resources.getString("TileSet.Error.ImageTooSmall").value || "Image area too small for tile grid.");

								error(new Error(msg));
								return;
							}
						}

						index++;
						next();
					}, function (err) {

						// 没有处理回调 → 直接报错
						if (!pfOnInvalid) {

							var msg = "{filepath}: {message}"
								.replace("{filepath}", currentPath)
								.replace("{message}", err && err.message ? err.message : err);

							error(new Error(msg));
							return;

						}

						// 调用回调
						var result;

						try {
							result = pfOnInvalid(item, index);
						}
						catch (ex) {
							error(ex);
							return;
						}

						WinJS.Promise.as(result)

							.then(function (shouldContinue) {

								if (shouldContinue) {

									index++;
									next();

								} else {

									var msg = "{filepath}: {message}"
										.replace("{filepath}", currentPath)
										.replace("{message}", err && err.message ? err.message : err);

									error(new Error(msg));

								}

							}, error);

					});

    		}

    		next();

    	});

    }
    WinJS.UI.Pages.define("/pages/singletile/singletile.html", {
        // 每当用户导航至该页面时都要调用此函数。它
    	// 使用应用程序的数据填充页面元素。
    	autoSaveTimer: null,
    	ready: function (element, options) {
    		var pageClass = this;
    		showLoading();
    		var dataSrc = new WinJS.Binding.List();
    		// TODO: 在此处初始化页面。
    		WinJS.Resources.processAll().then(function () {
    			var btnBack = document.getElementById("button-back");
    			var tileMedium = document.getElementById("medium-tile");
    			var tileWide = document.getElementById("wide-tile");
    			var tileLarge = document.getElementById("large-tile");
    			var tileBackground = document.getElementById("tile-background");
    			var tileCycleDelay = document.getElementById("tile-cycledelay");
    			var tileShowTileName = document.getElementById("tile-showtilename");
    			var tileForegroundColor = document.getElementById("tile-foregroundcolor");
    			var tileShowBadge = document.getElementById("tile-showbadge");
    			var picList = document.getElementById("pic-list");
    			var btnAdd = document.getElementById("pic-add");
    			var btnCpy = document.getElementById("pic-copy");
    			var btnRemove = document.getElementById("pic-remove");
    			var btnMvUp = document.getElementById("pic-moveup");
    			var btnMvDn = document.getElementById("pic-movedown");
    			var btnSave = document.getElementById("btn-save");
    			var imgMenuEl = document.getElementById("tileset-imgitemmenu");
    			var imgMenu = imgMenuEl.winControl;
    			var picListView = picList.winControl;
    			tileForegroundColor.winControl.labelOff = res.getString ("TileSet.Item.Light").value;
    			tileForegroundColor.winControl.labelOn = res.getString("TileSet.Item.Dark").value;
    			//tileForegroundColor.winControl.checked = true;
    			var picListChangeEvent = DomEvent.Utils.debounce(function () {
    				try {
    					picList.style.height = (picList.parentElement.getBoundingClientRect().height -
						picList.getBoundingClientRect().top) + "px";
    				} catch (e) { }
    			}, 200);
    			const labelNodeItemMap = {
    				medium: tileMedium,
    				wide: tileWide,
    				large: tileLarge
    			};
    			DomEvent.Monitor.observe(picList.parentElement, "resize", picListChangeEvent);
    			picListChangeEvent();
    			picListView.itemDataSource = dataSrc.dataSource;
    			btnCpy.disabled =
					btnRemove.disabled =
					btnMvUp.disabled =
					btnMvDn.disabled = true;
    			picListView.addEventListener("selectionchanging", function (e) {
    				var selection = picListView.selection;
    				selection.getItems().done(function (items) {
    					if (!items || items.length === 0) return;
    					var oldIndex = items[0].index;
    					var oldObj = dataSrc.getAt(oldIndex);
    					if (!oldObj) return;
    					try {
    						Object.keys(labelNodeItemMap).forEach(function (key) {
    							var frame = labelNodeItemMap[key];
    							if (!frame || !frame.contentWindow) return;
    							var table = frame.contentWindow.tileTableComponent;
    							if (!table) return;
    							oldObj.datas[key].scale = table.getImageScale();
    							oldObj.datas[key].offset = table.getImageOffset();
    						});
    					} catch (ex) {
    					}
    				});
    			});
    			picListView.addEventListener("selectionchanged", function () {
    				showLoading();
    				var selection = picListView.selection;
    				selection.getItems().done(function (items) {
    					btnMvUp.disabled = true;
    					btnMvDn.disabled = true;
    					btnRemove.disabled = true;
    					btnCpy.disabled = true;
    					if (!items || items.length === 0) {
    						hideLoading();
    						return;
    					}
    					var item = items[0];
    					var index = item.index;
    					btnRemove.disabled = false;
    					btnCpy.disabled = false;
    					if (index > 0) btnMvUp.disabled = false;
    					if (index < dataSrc.length - 1) btnMvDn.disabled = false;
    					if (getCachedUrlsLength() > 10) removeAllCachedUrls();
    					try {
							/// <var name="obj" type="ImageItemInfo" />
    						var obj = JSON.parse(JSON.stringify(dataSrc.getAt(index)));
    						getUrlFromFilePath(item.data.path, true).then(function (url) {
    							var promises = [];
    							Object.keys(labelNodeItemMap).forEach(function (item) {
    								var tileTable = labelNodeItemMap[item].contentWindow.tileTableComponent;
    								promises.push(WinJS.Promise.join([
										tileTable.setTilePicture(url),
										tileTable.setTilesImages([[obj.datas]])
    								]).then(function () {
    									var tileTable = labelNodeItemMap[item].contentWindow.tileTableComponent;
    									tileTable.setImageScale(obj.datas[item].scale);
    									tileTable.setImageOffset(obj.datas[item].offset);
    								}));
    							});
    							return WinJS.Promise.join(obj);
    						}, function (err) {
    							showTip(err.message || err, "error");
    							hideLoading();
    						}).then(function () {
    							hideLoading();
    						});
    					} catch (e) {
    						showTip(e.message || e, "error");
    						hideLoading();
    					}
    				}, hideLoading);
    			});
    			function changeCurrTotalFromList() {
    				try {
    					document.getElementById("pic-currtotal").textContent =
					   "{0}/{1}".replace("{0}", picListView.selection.getIndices().map(function (item) { return item + 1; }) || -1)
							   .replace("{1}", dataSrc.length);
    				} catch (e) { }
    			}
    			picListView.itemTemplate = function (item) {
    				var template = document.getElementById("pic-itemtemplate");
    				var retel = template.winControl.renderItem(item);
    				var ele = retel.element._value;
    				if (!previewImage) ele.querySelector(".image-item").classList.add("noimg");
    				else ele.querySelector(".image-item").classList.remove("noimg");
    				var imge = ele.querySelector("img");
    				imge.onload = function () {
    					imge.style.opacity = 1;
    				}
    				if (imge.complete) imge.style.opacity = 1;
    				item.then(function (item) {
    					var file = "";
    					try {
    						file = item.data.path;
    					} catch (e) { }
    					if (previewImage) {
    						getUrlFromFilePath(file).then(function (url) {
    							if (item.data.url == url) return;
    							if (imge.getAttribute("src") == url) return;
    							imge.src = url;
    							//item.data.url = url;
    						});
    					}
    				})
    				ele.oncontextmenu = function (ev) {
    					ev.preventDefault();
    					ev.stopPropagation();
    					var listView = picListView;
    					var index = listView.indexOfElement(ele);
    					if (index < 0) return;
    					listView.selection.set(index);
    					imgMenu._currentIndex = index;
    					document.getElementById("tileset-mcmd-moveup").winControl.disabled = (index <= 0);
    					document.getElementById("tileset-mcmd-movedown").winControl.disabled = (index >= dataSrc.length - 1);
    					imgMenu.show(this, "top");
    				};
    				return retel;
    			};
    			picListView.addEventListener("selectionchanged", changeCurrTotalFromList);
    			dataSrc.addEventListener("iteminserted", changeCurrTotalFromList);
    			dataSrc.addEventListener("itemremoved", changeCurrTotalFromList);

    			btnAdd.onclick = function () {

    				showLoading();

    				pickImagesSupported().then(function (files) {

    					if (!files || files.length === 0) {
    						hideLoading();
    						return;
    					}

    					files.forEach(function (file) {
    						var iii = new ImageItemInfo(file.path);
    						dataSrc.push(iii);
    					});

    					showTip(
							WinJS.Resources.getString("TileSet.Status.AddFiles").value
								.replace("{0}", files.length),
							"normal"
						);

    					hideLoading();

    				}, hideLoading);
    			};
    			btnCpy.onclick = function () {

    				var selection = picListView.selection;

    				selection.getItems().done(function (items) {

    					if (!items || items.length === 0) return;

    					var index = items[0].index;
    					var oldItem = dataSrc.getAt(index);

    					var copy = new ImageItemInfo(oldItem.path);

    					copy.datas = JSON.parse(JSON.stringify(oldItem.datas));
    					copy.url = oldItem.url;

    					dataSrc.splice(index + 1, 0, copy);

    					picListView.selection.set(index + 1);
    				});
    			};
    			btnMvUp.onclick = function () {

    				var selection = picListView.selection;

    				selection.getItems().done(function (items) {

    					if (!items || items.length === 0) return;

    					var index = items[0].index;
    					if (index <= 0) return;

    					var item = dataSrc.getAt(index);

    					dataSrc.splice(index, 1);
    					dataSrc.splice(index - 1, 0, item);

    					picListView.selection.set(index - 1);
    				});
    			};
    			btnMvDn.onclick = function () {

    				var selection = picListView.selection;

    				selection.getItems().done(function (items) {

    					if (!items || items.length === 0) return;

    					var index = items[0].index;
    					if (index >= dataSrc.length - 1) return;

    					var item = dataSrc.getAt(index);

    					dataSrc.splice(index, 1);
    					dataSrc.splice(index + 1, 0, item);

    					picListView.selection.set(index + 1);
    				});
    			};
    			btnRemove.onclick = function () {

    				var selection = picListView.selection;

    				selection.getItems().done(function (items) {

    					if (!items || items.length === 0) return;

    					var index = items[0].index;
    					var item = dataSrc.getAt(index);
    					var filepath = item.path;

    					var dialog = new Windows.UI.Popups.MessageDialog(
							(WinJS.Resources.getString("TileSet.RemoveTip.Text").value || "")
								.replace("{0}", filepath),
							WinJS.Resources.getString("TileSet.RemoveTip.Title").value
						);

    					dialog.commands.append(
							new Windows.UI.Popups.UICommand(
								WinJS.Resources.getString("TileSet.Item.Continue").value,
								function () {

									dataSrc.splice(index, 1);

									if (dataSrc.length > 0) {
										var newIndex = Math.min(index, dataSrc.length - 1);
										picListView.selection.set(newIndex);
									} else {
										var tiletable = document.getElementById("medium-tile").contentWindow.tileTableComponent;
										tiletable.clear && tiletable.clear();
									}
								}
							)
						);

    					dialog.commands.append(
							new Windows.UI.Popups.UICommand(
								WinJS.Resources.getString("TileSet.Item.Cancel").value
							)
						);

    					dialog.defaultCommandIndex = 0;
    					dialog.cancelCommandIndex = 1;

    					dialog.showAsync();
    				});
    			};
    			document.getElementById("tileset-mcmd-copy").winControl.onclick = function () {
    				var index = imgMenu._currentIndex;
    				if (index == null) return;
    				var oldItem = dataSrc.getAt(index);
    				var copy = new ImageItemInfo(oldItem.path);
    				copy.datas = JSON.parse(JSON.stringify(oldItem.datas));
    				copy.url = oldItem.url;
    				dataSrc.splice(index + 1, 0, copy);
    				picListView.selection.set(index + 1);
    			};
    			document.getElementById("tileset-mcmd-remove").winControl.onclick = function () {
    				var index = imgMenu._currentIndex;
    				if (index == null) return;
    				var item = dataSrc.getAt(index);
    				var filepath = item.path;
    				var dialog = new Windows.UI.Popups.MessageDialog(
						(WinJS.Resources.getString("TileSet.RemoveTip.Text").value || "").replace("{0}", filepath),
						WinJS.Resources.getString("TileSet.RemoveTip.Title").value
					);
    				dialog.commands.append(
						new Windows.UI.Popups.UICommand(
							WinJS.Resources.getString("TileSet.Item.Continue").value,
							function () {
								dataSrc.splice(index, 1);
								if (dataSrc.length > 0) {
									var newIndex = Math.min(index, dataSrc.length - 1);
									picListView.selection.set(newIndex);
								} else {
									var tiletable = document.getElementById("medium-tile").contentWindow.tileTableComponent;
									tiletable.clear && tiletable.clear();
								}
							}
						)
					);
    				dialog.commands.append(
						new Windows.UI.Popups.UICommand(WinJS.Resources.getString("TileSet.Item.Cancel").value)
					);
    				dialog.defaultCommandIndex = 0;
    				dialog.cancelCommandIndex = 1;
    				dialog.showAsync();
    			};
    			document.getElementById("tileset-mcmd-moveup").winControl.onclick = function () {
    				var index = imgMenu._currentIndex;
    				if (index == null || index <= 0) return;
    				var item = dataSrc.getAt(index);
    				dataSrc.splice(index, 1);
    				dataSrc.splice(index - 1, 0, item);
    				picListView.selection.set(index - 1);
    			};
    			document.getElementById("tileset-mcmd-movedown").winControl.onclick = function () {
    				var index = imgMenu._currentIndex;
    				if (index == null || index >= dataSrc.length - 1) return;
    				var item = dataSrc.getAt(index);
    				dataSrc.splice(index, 1);
    				dataSrc.splice(index + 1, 0, item);
    				picListView.selection.set(index + 1);
    			};
    			document.getElementById("tileset-mcmd-addbefore").winControl.onclick = function () {
    				showLoading();
    				var index = imgMenu._currentIndex;
    				if (index == null) {
    					hideLoading();
    					return;
    				}
    				pickImagesSupported().then(function (files) {
    					if (!files || files.length === 0) {
    						hideLoading();
    						return;
    					}
    					var insertIndex = index;
    					files.forEach(function (file, i) {
    						var item = new ImageItemInfo(file.path);
    						dataSrc.splice(insertIndex + i, 0, item);
    					});
    					showTip(
							WinJS.Resources.getString("TileSet.Status.AddFiles").value.replace("{0}", files.length),
							"normal"
						);
    					picListView.selection.set(insertIndex);
    					hideLoading();
    				}, hideLoading);
    			};
    			document.getElementById("tileset-mcmd-addafter").winControl.onclick = function () {
    				showLoading();
    				var index = imgMenu._currentIndex;
    				if (index == null) {
    					hideLoading();
    					return;
    				}
    				pickImagesSupported().then(function (files) {
    					if (!files || files.length === 0) {
    						hideLoading();
    						return;
    					}
    					var insertIndex = index + 1;
    					files.forEach(function (file, i) {
    						var item = new ImageItemInfo(file.path);
    						dataSrc.splice(insertIndex + i, 0, item);
    					});
    					showTip(
							WinJS.Resources.getString("TileSet.Status.AddFiles").value.replace("{0}", files.length),
							"normal"
						);
    					picListView.selection.set(insertIndex);
    					hideLoading();
    				}, hideLoading);
    			};

    			var autoSaveProjectId = 0;
    			var autoSaveProject = null;
    			var editProjectId = 0;
    			var editProject = null;
    			var willSaveChanges = false;
    			var lastAutoSaveIsCompleted = false;
    			var willCompleteCloseAutoSave = false;
    			btnBack.onclick = function () {
    				var msgdlg = Windows.UI.Popups.MessageDialog(res.getString("TileSet.Ask.NotSave").value, res.getString("TileSet.Ask.NotSave.Title").value);
    				msgdlg.commands.append(new Windows.UI.Popups.UICommand(res.getString("TileSet.Item.Back").value, function () {
    					willCompleteCloseAutoSave = true;
    					willSaveChanges = true;
    					if (pageClass.autoSaveTimer) clearTimeout(pageClass.autoSaveTimer);
    					switch (options.action) {
    						case "new":
    						case "edit":
    							if (!options.isRecovered)
    								return autoSaveProject.delete().then(WinJS.Navigation.back, WinJS.Navigation.back);
    						default:
    							return WinJS.Navigation.back();
    					}
    				}));
    				msgdlg.commands.append(new Windows.UI.Popups.UICommand(res.getString("TileSet.Item.Cancel").value));
    				msgdlg.cancelCommandIndex = 1;
    				msgdlg.showAsync();
    			};
    			btnBack.disabled = !WinJS.Navigation.canGoBack;
    			btnSave.onclick = function (e) {
    				var askdlg = new Windows.UI.Popups.MessageDialog(
						res.getString("TileSet.Ask.Save").value,
						res.getString("TileSet.Ask.Save.Title").value
					);
    				askdlg.commands.append(new Windows.UI.Popups.UICommand(
						res.getString("TileSet.Item.Save").value,
						function () {
							showLoading();
							lastAutoSaveIsCompleted = false;
							willSaveChanges = true;
							var pp = Gallery.ProcessingProject.create();
							var ppid = pp.id;
							var arrTM = [], arrTW = [], arrTL = [];
							return new Promise(function (c, e) {
								if (dataSrc.length < 5) {
									if (e) e(res.getString("TileSet.Error.ImageLengthLimit").value);
									return;
								}
								showLoading(res.getString("TileSet.Status.SavingLastAutoSave").value);
								var checkTimer = setInterval(function () {
									if (lastAutoSaveIsCompleted && c) c();
								}, 100);
							}).then(function () {
								return ExecutionLock.Foreground.acquire();
							}).then(function () {
								return new Promise(function (c) {
									setTimeout(function () {
										showLoading(res.getString("TileSet.Status.CheckingAllItems").value);
										if (c) c();
									}, 0);
								});
							}).then(function () {
								return new Promise(function (c, e) {
									dataSrc.forEach(function (item, index) {
										var keys = Object.keys(item.datas);
										keys.forEach(function (key) {
											var member = {
												path: item.path,
												scale: item.datas[key].scale,
												offset: item.datas[key].offset,
											};
											switch (key) {
												case Gallery.TileSize.medium:
													arrTM.push(member); break;
												case Gallery.TileSize.wide:
													arrTW.push(member); break;
												case Gallery.TileSize.large:
													arrTL.push(member); break;
											}
										});
									});
									for (var i = 0; i < dataSrc.length; i++) {
										var item = dataSrc.getAt(i);
										var keys = Object.keys(item.datas);
										for (var j = 0; j < keys.length; j++) {
											var key = keys[j];
											if (item.datas[key].scale == 0 || !item.datas[key].offset) {
												try {
													picListView.selection.set(i);
													picListView.ensureVisible(i);
												} catch (e) { }
												if (e) e(new Error(res.getString("TileSet.Error.ItemCheckedFailed").value));
												return;
											}
										}
									}
									if (c) c();
								});
							}).then(function () {
								Color.parse(tileBackground.value);
								showLoading(res.getString("TileSet.Status.CheckingAllImages").value);
								return checkImageListFromPath(arrTM, void 0, 1, 1).then(null, null, function (prog) {
									showLoading(
										res.getString("TileSet.Status.CheckingAllImages.WithProgress").value
										.replace("{0}", parseInt(prog.value / prog.total * 100))
										.replace("{1}", prog.value)
										.replace("{2}", prog.total)
									);
								});
							}).then(function () {
								showLoading(res.getString("TileSet.Status.CheckingAllImages").value);
								return checkImageListFromPath(arrTW, void 0, 1, 2).then(null, null, function (prog) {
									showLoading(
										res.getString("TileSet.Status.CheckingAllImages.WithProgress").value
										.replace("{0}", parseInt(prog.value / prog.total * 100))
										.replace("{1}", prog.value)
										.replace("{2}", prog.total)
									);
								});
							}).then(function () {
								showLoading(res.getString("TileSet.Status.CheckingAllImages").value);
								return checkImageListFromPath(arrTL, void 0, 2, 2).then(null, null, function (prog) {
									showLoading(
										res.getString("TileSet.Status.CheckingAllImages.WithProgress").value
										.replace("{0}", parseInt(prog.value / prog.total * 100))
										.replace("{1}", prog.value)
										.replace("{2}", prog.total)
									);
								});
							}).then(function () {
								var temppromise = Promise.as();
								showLoading(res.getString("TileSet.Status.BuildProject").value);
								var id = editProjectId;
								if (options.action == "new") {
									var newProject = Gallery.Project.SingleProject.create();
									id = newProject.id;
									temppromise = temppromise.then(function () {
										newProject.status = Gallery.projectStatus.processing;
										return newProject.save();
									});
								} else if (options.action == "edit") {
									editProject.status = Gallery.projectStatus.processing;
									temppromise = temppromise.then(function () {
										return editProject.save();
									});
								}
								var fenum = Windows.UI.StartScreen.ForegroundText;
								var obj = {
									action: options.action,
									id: id,
									type: Gallery.ProjectType.single,
									backgroundColor: tileBackground.value,
									cycleDelay: parseInt(tileCycleDelay.value),
									showTileName: tileShowTileName.winControl.checked,
									foregroundColor: tileForegroundColor.winControl.checked,
									showBadge: tileShowBadge.winControl.checked,
									imageList: (function () {
										var ret = [];
										dataSrc.forEach(function (item) {
											ret.push(new Gallery.ImageItemSingle({
												path: item.path,
												tiles: item.datas
											}))
										});
										return ret;
									})()
								};
								return temppromise.then(function () {
									showLoading(res.getString("TileSet.Status.BuildProcessingProject").value);
									return pp.writeData(obj).then(null, function (e) {
										pp.delete();
										WinJS.Promise.wrapError(e);
									});
								});
							}).then(function () {
								var initProgress = {
									currentIndex: 0,
									currentTile: 0
								};
								if (options.action == "edit") initProgress.currentIndex = -1;
								return pp.writeProgress(initProgress).then(null, function (e) {
									pp.delete();
									WinJS.Promise.wrapError(e);
								});
							}).then(function () {
								showLoading(res.getString("TileSet.Status.CleanTempProject").value);
								willCompleteCloseAutoSave = true;
								willSaveChanges = true;
								if (pageClass.autoSaveTimer) clearTimeout(pageClass.autoSaveTimer);
								return Promise.timeout(200).then(function () {
									autoSaveProject.delete().done(function () { }, function () { });
								});
							}).then(function () {
								showLoading(res.getString("TileSet.Status.LoadProgressingPage").value);
								return ExecutionLock.Foreground.release().then(null, WinJS.Promise.wrap).then(function () {
									return WinJS.Navigation.navigate("/pages/progresspage/progress.html", {
										id: pp.id
									});
								});
							}).then(null, function (ex) {
								hideLoadingAndShowError(ex);
								willSaveChanges = false;
								lastAutoSaveIsCompleted = false;
							}).done(function () {
								//ExecutionLock.Foreground.release();
							}, function () {
								ExecutionLock.Foreground.release();
							})
						}
					));
    				askdlg.commands.append(new Windows.UI.Popups.UICommand(res.getString("TileSet.Item.Cancel").value));
    				askdlg.cancelCommandIndex = 1;
    				return askdlg.showAsync();
    			};

    			function buildAutoSaveContent(previousAction, projectId) {
    				var obj = {
    					action: "recover",
    					previousAction: previousAction,
    					projectId: projectId,
    					type: Gallery.ProjectType.single,
    					tileBackground: tileBackground.value,
    					cycleDelay: tileCycleDelay.value,
    					showNameOnTile: tileShowTileName.winControl.checked,
    					tileForegroundColor: tileForegroundColor.winControl.checked,
						showBadge: tileShowBadge.winControl.checked,
    					imageList: dataSrc._getArray(),
    					currentIndex: picListView.selection.getIndices()
    				};
    				if (previousAction == "new") delete obj.projectId;
    				return obj;
    			}
    			function recoverAutoSaveContent(jsonObj) {
    				tileBackground.value = jsonObj.tileBackground;
    				tileCycleDelay.value = jsonObj.cycleDelay;
    				tileShowTileName.winControl.checked = jsonObj.showNameOnTile;
    				tileForegroundColor.winControl.checked = jsonObj.tileForegroundColor;
    				tileShowBadge.winControl.checked = jsonObj.showBadge;
    				triggerChange(tileBackground);
    				triggerChange(tileCycleDelay);
    				triggerChange(tileShowTileName.winControl);
    				triggerChange(tileForegroundColor.winControl);
    				triggerChange(tileShowBadge.winControl);
    				dataSrc = new WinJS.Binding.List(jsonObj.imageList);
    				picListView.itemDataSource = dataSrc.dataSource;
    				picListView.selection.set(jsonObj.currentIndex);
    				try {
    					picListView.ensureVisible (jsonObj.currentIndex);
    				} catch (e) { }
    			}

    			var loadPromise = [];
    			Object.keys(labelNodeItemMap).forEach(function (item) {
    				loadPromise.push(new Promise(function (s) {
    					labelNodeItemMap[item].addEventListener("load", function () {
    						if (s) s();
    					});
    					labelNodeItemMap[item].src = "/pages/tiletable/tiletable.html";
    				}))
    			});
    			tileBackground.oninput = tileBackground.onchange = function (e) {
    				Object.keys(labelNodeItemMap).forEach(function (item) {
    					labelNodeItemMap[item].contentWindow.tileTableComponent.changeBackgroundColor(e.target.value);
    				});
    			};
    			return WinJS.Promise.join(loadPromise).then(function () {
    				var lastchange = null;
    				var t_changeData = DomEvent.Utils.throttle(function (iIndex, oNewValue) {
    					dataSrc.setAt(iIndex, oNewValue);
    				}, 100);
    				var d_changeData = DomEvent.Utils.debounce(function (iIndex, oNewValue) {
    					dataSrc.setAt(iIndex, oNewValue);
    				}, 100);
    				Object.keys(labelNodeItemMap).forEach(function (item) {
    					var tileTable = labelNodeItemMap[item].contentWindow.tileTableComponent;
    					tileTable.addImageChangeListener(function (detail) {
    						var selection = picListView.selection;
    						selection.getItems().done(function (items) {
    							if (!items || items.length === 0) return;
    							var index = items[0].index;
    							var obj = items[0].data;
    							if (!obj || !obj.datas) return;
    							var type = item; // 这里 item 是 Object.keys(labelNodeItemMap) 里的 key
    							obj.datas[type].scale = detail.scale;
    							obj.datas[type].offset = detail.offset;
    							d_changeData(index, obj);
    							dataSrc.notifyMutated(index);
    						});
    					});
    					tileTable.changeBackgroundColor("#1E90FF");
    				});
    				tileBackground.value = "#1E90FF";
    			}).then(function () {
    				if (!options) {
    					options = {
    						action: "new"
    					};
    				}
    				options.action = options.action || "new";
    				var counter = 0;
    				var limit = 10;
    				switch (options.action) {
    					case "new":
    						return Gallery.TempProjectManager.create().then(function (tempproj) {
    							/// <param name="tempproj" type="Gallery.TempProject" />
    							autoSaveProject = tempproj;
    							autoSaveProjectId = autoSaveProject.id;
    							var autoSaveHandler = function () {
    								try {
    									pageClass.autoSaveTimer = null;
    									autoSaveProject.datas = buildAutoSaveContent("new");
    									autoSaveProject.save().then(function () {
    										if (counter % limit == limit - 1) {
    											showTip(res.getString("TileSet.Info.AutoSave").value, "normal", 3000);
    											counter = 0;
    										} else {
    											counter++;
    										}
    										if (!willSaveChanges) pageClass.autoSaveTimer = setTimeout(autoSaveHandler, 5000);
    										else {
    											lastAutoSaveIsCompleted = true;
    											var timeCounter = setInterval(function () {
    												if (willCompleteCloseAutoSave) {
    													clearInterval(timeCounter);
    												} else {
    													if (!willSaveChanges) {
    														clearInterval(timeCounter);
    														pageClass.autoSaveTimer = setTimeout(autoSaveHandler, 5000);
    													}
    												}
    											}, 200);
    										}
    									}, function (error) {
    										showTip(res.getString("TileSet.Error.AutoSaveFailed").value.replace("{0}", error.message || error), "error", 5000);
    									});
    								} catch (error) {
    									showTip(res.getString("TileSet.Error.AutoSaveFailed").value.replace("{0}", error.message || error), "error", 5000);
    								}
    							};
    							pageClass.autoSaveTimer = setTimeout(autoSaveHandler, 5000);
    							autoSaveHandler();
    						});
    						break;
    					case "edit":
    						return (function () {
    							showLoading(res.getString("TileSet.Status.LoadingProject").value);
    							var pm = Gallery.ProjectManager;
    							editProjectId = options.id;
    							return ExecutionLock.Foreground.acquire(5000).then(function () {
    								return pm.getProject(editProjectId);
    							}).then(function (sproj) {
    								/// <param name="sproj" type="Gallery.Project.SingleProject" />
    								editProject = sproj;
    								tileBackground.value = editProject.backgroundColor;
    								tileCycleDelay.value = editProject.cycleDelay;
    								tileShowTileName.winControl.checked = editProject.showDisplayName;
    								tileShowBadge.winControl.checked = editProject.showBadge;
    								tileForegroundColor.winControl.checked = editProject.foregroundText;
    								triggerChange(tileBackground);
    								triggerChange(tileCycleDelay);
    								triggerChange(tileShowTileName.winControl);
    								triggerChange(tileShowBadge.winControl);
    								triggerChange(tileForegroundColor.winControl);
    								return sproj.getImageManager();
    							}).then(function (imgmgr) {
									/// <param name="imgmgr" type="Gallery.ImageManager" />
    								return imgmgr.forEach(function (item) {
    									/// <param name="item" type="Gallery.ImageItemSingle" />
    									dataSrc.push((function (i) {
    										var imgitem = new ImageItemInfo(i.path);
    										imgitem.datas = i.tiles;
    										imgitem.elder = JSON.parse(JSON.stringify(imgitem));
    										return imgitem;
    									})(item));
    								});
    							}).then(function () {
    								picListView.selection.set(0);
    								hideLoading();
    								var autoSaveHandler = function () {
    									try {
    										pageClass.autoSaveTimer = null;
    										autoSaveProject.datas = buildAutoSaveContent("edit", editProjectId);
    										autoSaveProject.save().then(function () {
    											if (counter % limit == limit - 1) {
    												showTip(res.getString("TileSet.Info.AutoSave").value, "normal", 3000);
    												counter = 0;
    											} else {
    												counter++;
    											}
    											if (!willSaveChanges) pageClass.autoSaveTimer = setTimeout(autoSaveHandler, 5000);
    											else {
    												lastAutoSaveIsCompleted = true;
    												var timeCounter = setInterval(function () {
    													if (willCompleteCloseAutoSave) {
    														clearInterval(timeCounter);
    													} else {
    														if (!willSaveChanges) {
    															clearInterval(timeCounter);
    															pageClass.autoSaveTimer = setTimeout(autoSaveHandler, 5000);
    														}
    													}
    												}, 200);
    											}
    										}, function (error) {
    											showTip(res.getString("TileSet.Error.AutoSaveFailed").value.replace("{0}", error.message || error), "error", 5000);
    										});
    									} catch (e) { }
    								};
    								var tpm = Gallery.TempProjectManager;
    								return tpm.create().then(function (tp) {
    									autoSaveProject = tp;
    									autoSaveProjectId = tp.id;
    									pageClass.autoSaveTimer = setTimeout(autoSaveHandler, 5000);
    									autoSaveHandler();
    								});
    							}, hideLoadingAndShowError).done(function () {
    								ExecutionLock.Foreground.release();
    							}, function () {
    								ExecutionLock.Foreground.release();
    							});
    						})();
    						break;
    					case "recover":
    						return (function () {
    							showLoading(res.getString("TileSet.Status.RecoverEdited").value);
    							var tpm = Gallery.TempProjectManager;
    							var pm = Gallery.ProjectManager;
    							autoSaveProjectId = options.id;
    							return ExecutionLock.Foreground.acquire(5000).then(function () {
    								return tpm.open(autoSaveProjectId);
    							}).then(function (tp) {
    								autoSaveProject = tp;
    								return autoSaveProject.open();
    							}).then(function (tp) {
    								recoverAutoSaveContent(tp.datas);
    								options.action = tp.datas.previousAction;
    								options.id = tp.datas.projectId;
    								options.type = tp.datas.type;
    								options.isRecovered = true;
    								if (options.action == "edit") {
    									editProjectId = tp.datas.projectId;
    									return pm.getProject(editProjectId).then(function (p) {
    										editProject = p;
    									});
    								}
    							}).then(function () {
    								hideLoading();
    								var autoSaveHandler = function () {
    									try {
    										pageClass.autoSaveTimer = null;
    										autoSaveProject.datas = buildAutoSaveContent(options.action, editProjectId);
    										autoSaveProject.save().then(function () {
    											if (counter % limit == limit - 1) {
    												showTip(res.getString("TileSet.Info.AutoSave").value, "normal", 3000);
    												counter = 0;
    											} else {
    												counter++;
    											}
    											if (!willSaveChanges) pageClass.autoSaveTimer = setTimeout(autoSaveHandler, 5000);
    											else {
    												lastAutoSaveIsCompleted = true;
    												var timeCounter = setInterval(function () {
    													if (willCompleteCloseAutoSave) {
    														clearInterval(timeCounter);
    													} else {
    														if (!willSaveChanges) {
    															clearInterval(timeCounter);
    															pageClass.autoSaveTimer = setTimeout(autoSaveHandler, 5000);
    														}
    													}
    												}, 200);
    											}
    										}, function (error) {
    											showTip(res.getString("TileSet.Error.AutoSaveFailed").value.replace("{0}", error.message || error), "error", 5000);
    										});
    									} catch (e) { }
    								};
    								pageClass.autoSaveTimer = setTimeout(autoSaveHandler, 5000);
    							}, hideLoadingAndShowError).done(function () {
    								ExecutionLock.Foreground.release();
    							}, function () {
    								ExecutionLock.Foreground.release();
    							});
    						})();
    						break;
    				}
    			});
    		}).then(function () {
    			hideLoading();
    			//ExecutionLock.Foreground.release();
    		}, function (ex) {
    			hideLoadingAndShowError(ex);
    			//ExecutionLock.Foreground.release();
    		});
        },

        unload: function () {
        	// TODO: 响应导航到其他页。
        	hideLoading();
        	hideTip();
        	removeAllCachedUrls();
        	if (this.autoSaveTimer) clearTimeout(this.autoSaveTimer);
        },

        updateLayout: function (element) {
            /// <param name="element" domElement="true" />

            // TODO: 响应布局的更改。
        }
    });
})();
