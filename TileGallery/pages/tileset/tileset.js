// 有关“页面控制”模板的简介，请参阅以下文档:
// http://go.microsoft.com/fwlink/?LinkId=232511
/// <reference path="//Microsoft.WinJS.2.0/js/base.js" />
/// <reference path="//Microsoft.WinJS.2.0/js/ui.js" />
/// <reference path="/pages/tiletable/tiletable.js" />
/// <reference path="/js/project.js" />
(function() {
    "use strict";
    var localSettings = Windows.Storage.ApplicationData.current.localSettings;
    var localFolder = Windows.Storage.ApplicationData.current.localFolder;
    function setupRangeControl(rangeEl, callback) {
        var container = document.createElement("div");
        container.className = "range-control";

        // 减号按钮
        var btnMinus = document.createElement("button");
        btnMinus.innerText = "";
        btnMinus.type = "button";
        container.appendChild(btnMinus);

        // 插入 range
        rangeEl.parentNode.insertBefore(container, rangeEl);
        container.appendChild(rangeEl);

        // 显示值的 span
        var spanValue = document.createElement("span");
        spanValue.className = "range-value";
        spanValue.innerText = rangeEl.value;
        container.appendChild(spanValue);

        // 双击 span 变成可输入
        spanValue.ondblclick = function() {
            var input = document.createElement("input");
            input.type = "number";
            input.value = rangeEl.value;
            input.style.width = "50px"; // 可调整
            input.style.margin = "0 5px";
            input.style.textAlign = "center";
            spanValue.parentNode.replaceChild(input, spanValue);
            input.focus();
            input.select();

            function commit() {
                var val = parseFloat(input.value);
                if (!isNaN(val)) {
                    rangeEl.value = val;
                    spanValue.innerText = val;
                    if (callback) callback(val);
                }
                input.parentNode.replaceChild(spanValue, input);
            }

            input.onblur = commit;
            input.onkeydown = function(e) {
                if (e.key === "Enter" || e.keyCode === 13) {
                    commit();
                } else if (e.key === "Escape" || e.keyCode === 27) {
                    // 取消修改
                    input.parentNode.replaceChild(spanValue, input);
                }
            };
        };

        // 按钮逻辑
        btnMinus.onclick = function() {
            var step = parseFloat(rangeEl.step, 10) || 1;
            rangeEl.value = Math.max(parseFloat(rangeEl.min, 10), parseFloat(rangeEl.value, 10) - step);
            spanValue.innerText = rangeEl.value;
            if (document.createEvent) {
                var evt = document.createEvent("HTMLEvents");
                evt.initEvent("change", true, false);
                rangeEl.dispatchEvent(evt);
            }
            if (callback) callback(rangeEl.value);
        };

        var btnPlus = document.createElement("button");
        btnPlus.innerText = "";
        btnPlus.type = "button";
        container.appendChild(btnPlus);
        btnPlus.onclick = function() {
            var step = parseFloat(rangeEl.step, 10) || 1;
            rangeEl.value = Math.min(parseFloat(rangeEl.max, 10), parseFloat(rangeEl.value, 10) + step);
            spanValue.innerText = rangeEl.value;
            if (document.createEvent) {
                var evt = document.createEvent("HTMLEvents");
                evt.initEvent("change", true, false);
                rangeEl.dispatchEvent(evt);
            }
            if (callback) callback(rangeEl.value);
        };

        // range 变化同步 span
        rangeEl.oninput = rangeEl.onchange = function() {
            spanValue.innerText = rangeEl.value;
            if (callback) callback(rangeEl.value);
        };
    }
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
        return new WinJS.Promise(function(complete, error) {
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
                    .done(function(file) {
                        file.openAsync(Windows.Storage.FileAccessMode.read)
                            .done(function(stream) {
                                try {
                                    var url = URL.createObjectURL(stream, { oneTimeOnly: !reuse });
                                    if (reuse) {
                                        _cache[path] = url;
                                    }
                                    complete(url);
                                } catch (ex) {
                                    error(ex);
                                }
                            }, function(err) {
                                error(err);
                            });
                    }, function(err) {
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
                } catch (ex) {}
            }
        }
        getUrlFromFilePath._cache = {}; // 重置缓存
    }
    function getCachedUrlsLength() {
        var _cache = getUrlFromFilePath._cache;
        if (!_cache) return 0; // 没有缓存
        return Object.keys(_cache).length;
    }
	/**
	 * 表示一个图像项的信息，包含路径、缩放、偏移以及切片数据等。
	 * @constructor
	 * @param {string} swPath - 图像的路径。
	 * @param {number} [dScale] - 缩放比例，默认为0。
	 * @param {{x: number, y: number}} [posOffset] - 偏移量对象，包含x和y属性。
	 */
    function ImageItemInfo(swPath, dScale, posOffset) {
    	/** @type {string} 图像的完整路径。 */
    	this.path = swPath || "";
    	/**
		 * 从路径中提取的文件名（只读）。
		 * @type {string}
		 * @readonly
		 */
        Object.defineProperty(this, "name", {
            get: function() {
                if (!this.path) return "";
                var fileName = (this.path || "").split("/").pop().split("\\").pop();
                return fileName;
            },
            enumerable: true
        });
    	/** @type {number} 缩放比例，默认为0。 */
        this.scale = dScale;
        if (this.scale === null || typeof this.scale === "undefined") this.scale = 0;
    	/**
		 * 偏移量对象，包含x和y坐标，可能为null。
		 * @type {?{x: number, y: number}}
		 */
        this.offset = posOffset || null;
    	/** @type {string} 图像的URL，等同于path。 */
        this.url = this.path;
    	/**
		 * 格式化的缩放百分比显示（只读）。
		 * @type {string}
		 * @readonly
		 */
        Object.defineProperty(this, "scaleDisplay", {
            get: function() {
                if (this.scale === null || typeof this.scale === "undefined") return "null";
            	try {
            		return (this.scale * 100).toFixed(2) + "%";
            	} catch (e) {
            		return "null";
            	}
            },
            enumerable: true
        });
    	/**
		 * 格式化的偏移量显示（只读）。
		 * @type {string}
		 * @readonly
		 */
        Object.defineProperty(this, "offsetDisplay", {
            get: function() {
                if (this.offset === null || typeof this.offset === "undefined") return "null";
            	try {
            		return "(" + this.offset.x.toFixed(2) + ", " + this.offset.y.toFixed(2) + ")";
            	} catch (e) {
            		return "null";
            	}
            },
            enumerable: true
        });
    	/**
		 * 切片数据，三维数组：[行][列][尺寸]，每个元素存储对应位置的切片信息。
		 * 尺寸可以是"medium"、"wide"、"large"等。
		 * @type {Array<Array<Dictionary<string>>>}
		 */
        this.tiles = []; // tiles [<row>(y)] [<column>(x)] [<size>(medium|wide|large)]
    	/**
		 * 旧数据，用于比较变化（可能为null）。
		 * @type {?ImageItemInfo}
		 */
        this.elderData = null;
    	/**
		 * 判断当前对象是否相对于elderData发生了变化（只读）。
		 * 注意：比较了scale、offset.x、offset.y和path，但原代码中有一处笔误（`this.elder.path`应为`this.elderData.path`）。
		 * @type {boolean}
		 * @readonly
		 */
        Object.defineProperty(this, "isChanged", {
        	get: function () {
        		if (this.elderData == null || typeof this.elderData == "undefined")
        			return true;
        		else return this.elderData.scale != this.scale ||
					this.elderData.offset.x != this.offset.x ||
					this.elderData.offset.y != this.offset.y ||
					this.elderData.path != this.path;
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
        timer = setTimeout(function() {
            setTimeout(hideLoading, 10);
        }, 600000); // 可能会遇到无法消失的情况。这里设置超过 10 分钟自动消失
    }
    function hideLoading() {
    	try {
    		if (timer) clearTimeout(timer);
    		var loadingform = document.getElementById("tileset-loadingframe");
    		loadingform.style.opacity = 0;
    		timer = setTimeout(function() {
    			loadingform.style.display = "none";
    			timer = null;
    		}, 500);
    	} catch (e) {}
    }
    function setLoadingText(text) {
        var loadingform = document.getElementById("tileset-loadingframe");
        loadingform.querySelector(".text").textContent = text;
    }
    var timer2 = null;
    function showTip(text, status, timeout) {
        if (typeof timeout === "undefined") timeout = 5000;
        var tipnode = document.getElementById("tileset-tip");
        if (timer2) clearTimeout(timer2);
        timer2 = null;
        const statusList = [
            "normal",
            "warning",
            "error",
            "info"
        ];
        statusList.forEach(function(sc) {
            if (tipnode.classList.contains(sc)) tipnode.classList.remove(sc);
        });
        if (statusList.indexOf(status) >= 0) tipnode.classList.add(status);
        if (!tipnode.classList.contains("show")) tipnode.classList.add("show");
        tipnode.querySelector(".content").textContent = text;
        timer2 = setTimeout(function() {
            timer2 = null;
            tipnode.classList.remove("show");
        }, timeout);
    }
    function hideTip() {
    	try {
    		var tipnode = document.getElementById("tileset-tip");
    		if (timer2) clearTimeout(timer2);
    		tipnode.classList.remove("show");
    	} catch (e) {}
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
        return new Promise(function(c, e) {
            function cleanup() {
                img.onload = null;
                img.onerror = null;
                try { img.removeNode(true); } catch (e) {}
            }
            img.onload = function () {
            	var result = {
            		width: img.width,
            		height: img.height
            	};
            	if (c) c(result);
                cleanup();
            };
            img.onerror = function(ex) {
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
        return getUrlFromFilePath(path).then(function(url) {
            cacheurl = url;
            return checkImage(url);
        }).then(function(res) {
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
								.replace("{message}", WinJS.Resources.getString ("TileSet.Error.ImageTooSmall").value || "Image area too small for tile grid.");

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
    WinJS.UI.Pages.define("/pages/tileset/tileset.html", {
        // 每当用户导航至该页面时都要调用此函数。它
        // 使用应用程序的数据填充页面元素。
        autoSaveTimer: null,
        ready: function(element, options) {
            // TODO: 在此处初始化页面。
            showLoading();
            var res = WinJS.Resources;
            var pageClass = this;
            var de = DomEvent;
            var dt = de.Types;
            var dm = de.Monitor;

            var blockgc = document.getElementById("tileset-globalconfig");
            var blockcc = document.getElementById("tileset-currentconfig");
            var gc_content = blockgc.querySelector(".content");
            var cc_content = blockcc.querySelector(".content");

            var rowrange = document.getElementById("tileset-range-row");
            var colrange = document.getElementById("tileset-range-column");
            var adjust = document.querySelector(".tileset .adjust");
            var colorinput = document.getElementById("tileset-backgroundcolor");
            var zoomrange = document.getElementById("tileset-scale");
            var centerdisp = document.getElementById("tileset-centerdisplay");
            var cycledelay = document.getElementById("tileset-cycledelay");
            var savebtn = document.getElementById("tileset-save");

            var picscale = document.getElementById("pic-scale");
            var poffsetx = document.getElementById("pic-offset-x");
            var poffsety = document.getElementById("pic-offset-y");
            var presetos = document.getElementById("pic-resetos");

            var btnadd = document.getElementById("pic-add");
            var btncpy = document.getElementById("pic-copy");
            var btnremove = document.getElementById("pic-remove");
            var btnmvup = document.getElementById("pic-moveup");
            var btnmvdn = document.getElementById("pic-movedown");

            var win10toggleEl = document.getElementById("tileset-win10mode");
            var win10toggle = win10toggleEl.winControl;
            win10toggle.checked = false;
            var tiletable = adjust.contentWindow.tileTableComponent;

            var piclist = document.getElementById("pic-list");
            var datasrc = new WinJS.Binding.List();
            WinJS.Promise.join ([
				WinJS.Resources.processAll(),
				new Promise (function (c) {
					adjust.onload = function() {
						tiletable = adjust.contentWindow.tileTableComponent;
						tiletable.setSize(1, 1);
						rowrange.value = 1;
						colrange.value = 1;
						colorinput.value = "#1E90FF";
						tiletable.changeBackgroundColor(colorinput.value);
						tiletable.isWin10Mode = false;
						win10toggle.addEventListener("change", function() {
							if (!tiletable) return;
							tiletable.isWin10Mode = win10toggle.checked;
						});
						//tiletable.setCenterDisplay(localSettings.values["centerDisplay"] || false);
						centerdisp.winControl.checked = localSettings.values["centerDisplay"] || false;
						var lastchange = null;
						var t_changeData = DomEvent.Utils.throttle(function(iIndex, oNewValue) {
							datasrc.setAt(iIndex, oNewValue);
						}, 50);
						var d_changeData = DomEvent.Utils.debounce(function(iIndex, oNewValue) {
							datasrc.setAt(iIndex, oNewValue);
						}, 50);
						tiletable.addImageChangeListener(function(detail) {
							var selection = piclist.winControl.selection;
							selection.getItems().done(function(items) {
								if (!items || items.length === 0) return;
								var index = items[0].index;

								var oldItem = datasrc.getAt(index);
								var newItem = new ImageItemInfo(oldItem.path);
								newItem.url = oldItem.url;
								newItem.scale = detail.scale;
								newItem.offset = detail.offset;
								d_changeData(index, newItem);

								picscale.value = detail.scale * 100;
								var scaledisplay = picscale.parentNode.querySelector(".range-value");
								if (scaledisplay) scaledisplay.textContent = picscale.value;
								poffsetx.value = Math.round(detail.offset.x);
								poffsety.value = Math.round(detail.offset.y);
							});
						});
						tiletable.setCenterDisplay(centerdisp.winControl.checked);
						//tiletable.setTilePicture("/images/163.jpg");
						if (c) c ();
					};
				})
            ]).then(function() {
                hideLoading();

                document.getElementById("tileset-globalconfig-folder").onclick = function() {
                    blockgc.classList.toggle("fold");
                };
                document.getElementById("tileset-currentconfig-folder").onclick = function() {
                    blockcc.classList.toggle("fold");
                };
                dm.observe(gc_content.querySelector(".setitems"), dt.scrollresize, function(e) {
                    blockgc.style.height = (41 + gc_content.scrollHeight) + "px";
                });
                dm.observe(cc_content.querySelector(".setitems"), dt.scrollresize, function(e) {
                    blockcc.style.height = (41 + cc_content.scrollHeight) + "px";
                });

                setupRangeControl(rowrange, function(value) {
                    if (tiletable) tiletable.setRow(value);
                });
                setupRangeControl(colrange, function(value) {
                    if (tiletable) tiletable.setColumn(value);
                });
                setupRangeControl(zoomrange, function(value) {
                    if (adjust.contentWindow) {
                        var container = adjust.contentWindow.document.body.querySelector(".tiletable.page .container");
                        container.style.zoom = value * 0.01;
                    }
                });
                centerdisp.winControl.addEventListener("change", function() {
                    tiletable.setCenterDisplay(centerdisp.winControl.checked);
                });

                function updateControls() {
                    var scale = tiletable.getImageScale() * 100; // 转为百分比
                    var offset = tiletable.getImageOffset();
                    picscale.value = scale.toFixed(2);
                    poffsetx.value = Math.round(offset.x);
                    poffsety.value = Math.round(offset.y);
                }
                setupRangeControl(picscale, function(value) {
                    // value 是 input 的 value（百分比）
                    var scale = parseFloat(value) / 100;
                    var offset = tiletable.getImageOffset();
                    tiletable.setImageScale(scale);
                    tiletable.setImageOffset(offset.x, offset.y);
                });
                poffsetx.onchange = function() {
                    var offset = tiletable.getImageOffset();
                    var x = parseInt(poffsetx.value, 10);
                    tiletable.setImageOffset(x, offset.y);
                };
                poffsety.onchange = function() {
                    var offset = tiletable.getImageOffset();
                    var y = parseInt(poffsety.value, 10);
                    tiletable.setImageOffset(offset.x, y);
                };
                colorinput.oninput = colorinput.onchange = function(e) {
                    tiletable.changeBackgroundColor(this.value);
                }
                presetos.onclick = function(e) {
                    tiletable.resetOffsetAndScale();
                };

                var rpchangeh = function(e) {
                    var side = document.querySelector(".tileset .side .main");
                    var ph = side.clientHeight || side.getBoundingClientRect().height;
                    var ct = piclist.offsetTop || piclist.getBoundingClientRect().top;
                    piclist.style.height = (ph - ct) + "px";
                };
                dm.observe(piclist, dt.position, rpchangeh);
                dm.observe(piclist.parentNode, dt.resize, rpchangeh);
                setTimeout(rpchangeh, 100);
                piclist.winControl.itemDataSource = datasrc.dataSource;
                // piclist.winControl.itemTemplate = document.getElementById("image-itemtemplate");
                piclist.winControl.selectionMode = "single";
                piclist.winControl.tapBehavior = "directSelect";
                piclist.winControl.layout = new WinJS.UI.ListLayout();
                piclist.winControl.itemsReorderable = true;

                btncpy.disabled = btnremove.disabled = btnmvup.disabled = btnmvdn.disabled = true;
                piclist.winControl.addEventListener("selectionchanged", function() {
                    showLoading();
                    var selection = piclist.winControl.selection;
                    changeCurrTotalFromList();
                    selection.getItems().done(function(items) {
                        btnmvup.disabled = true;
                        btnmvdn.disabled = true;
                        btnremove.disabled = true;
                        btncpy.disabled = true;
                        if (!items || items.length === 0) {
                            hideLoading();
                            return;
                        }
                        var item = items[0];
                        var index = item.index;
                        btnremove.disabled = false;
                        btncpy.disabled = false;
                        if (index > 0) {
                            btnmvup.disabled = false;
                        }
                        if (index < datasrc.length - 1) {
                            btnmvdn.disabled = false;
                        }
                        if (getCachedUrlsLength() > 10)
                            removeAllCachedUrls();
                        var currfile = document.getElementById("pic-current");
                        try {
                            currfile.value = item.data.path;
                        } catch (e) {
                            currfile.value = "";
                        }
                        setTimeout(function() {
                            currfile.setSelectionRange(currfile.value.length, currfile.value.length);
                            currfile.scrollLeft = currfile.scrollWidth;
                        }, 100);
                        try {
                            getUrlFromFilePath(item.data.path, true).then(function(url) {
                                WinJS.Promise.join([
                                    tiletable.setTilePicture(url),
                                    tiletable.setTilesImages(item.data.tiles)
                                ]).then(function() {
                                    tiletable.setImageScale(item.data.scale);
                                    tiletable.setImageOffset(item.data.offset);
                                    hideLoading();
                                }, function(ex) {
                                    showTip(ex.message || ex, "error");
                                    hideLoading();
                                });
                            }, function(err) {
                            	showTip(item.data.path + ": " + (err.message || err), "error");
                                WinJS.Promise.join([
                                    tiletable.setTilePicture(""),
                                    tiletable.setTilesImages(item.data.tiles)
                                ]).then(function() {
                                    tiletable.setImageScale(item.data.scale);
                                    tiletable.setImageOffset(item.data.offset);
                                    hideLoading();
                                }, function(e) {
                                    if (item.data.tiles && item.data.tiles.length > 0) {
                                        showTip(res.getString("TileSet.Error.CannotOpen").value, "error");
                                    }
                                    hideLoading();
                                });
                            });
                        } catch (e) {
                        	showTip((e.message || e.description || e), "error");
                            hideLoading();
                        }
                    }, hideLoading);
                });
                function changeCurrTotalFromList() {
                	try {
                		document.getElementById("pic-currtotal").textContent =
					   "{0}/{1}".replace("{0}", piclist.winControl.selection.getIndices().map(function (item) { return item + 1; }) || -1)
							   .replace("{1}", datasrc.length);
                	} catch (e) { }
                }
                datasrc.addEventListener("iteminserted", changeCurrTotalFromList);
                datasrc.addEventListener("itemremoved", changeCurrTotalFromList);
                btnadd.onclick = function() {
                    showLoading();
                    var self = this;
                    var lctrl = piclist.winControl;
                    pickImagesSupported().then(function(files) {
                        var promises = [];
                        var pudict = {};
                        files.forEach(function(file) {
                            datasrc.push(new ImageItemInfo(file.path, null, null));
                        });
                        showTip(res.getString("TileSet.Status.AddFiles").value.replace("{0}", files.length), "normal");
                        hideLoading();
                    }, hideLoading);
                };
                btncpy.onclick = function() {
                    var selection = piclist.winControl.selection;
                    selection.getItems().done(function(items) {
                        if (!items || items.length === 0) return;
                        var index = items[0].index;
                        var oldItem = datasrc.getAt(index);
                        var copy = new ImageItemInfo(oldItem.path, oldItem.scale, oldItem.offset);
                        copy.url = oldItem.url;
                        datasrc.splice(index + 1, 0, copy);
                        piclist.winControl.selection.set(index + 1);
                    });
                };
                btnmvup.onclick = function() {
                    var selection = piclist.winControl.selection;
                    selection.getItems().done(function(items) {
                        if (!items || items.length === 0) return;
                        var index = items[0].index;
                        if (index <= 0) return;
                        var item = datasrc.getAt(index);
                        datasrc.splice(index, 1);
                        datasrc.splice(index - 1, 0, item);
                        piclist.winControl.selection.set(index - 1);
                    });
                };
                btnmvdn.onclick = function() {
                    var selection = piclist.winControl.selection;
                    selection.getItems().done(function(items) {
                        if (!items || items.length === 0) return;
                        var index = items[0].index;
                        if (index >= datasrc.length - 1) return;
                        var item = datasrc.getAt(index);
                        datasrc.splice(index, 1);
                        datasrc.splice(index + 1, 0, item);
                        piclist.winControl.selection.set(index + 1);
                    });
                };
                btnremove.onclick = function() {
                    var selection = piclist.winControl.selection;
                    selection.getItems().done(function(items) {
                        if (!items || items.length === 0) return;
                        var index = items[0].index;
                        var item = datasrc.getAt(index);
                        var filepath = item.path;
                        var dialog = new Windows.UI.Popups.MessageDialog(
                            (res.getString("TileSet.RemoveTip.Text").value || "").replace("{0}", filepath),
                            res.getString("TileSet.RemoveTip.Title").value
                        );
                        dialog.commands.append(
                            new Windows.UI.Popups.UICommand(res.getString("TileSet.Item.Continue").value, function() {
                                datasrc.splice(index, 1);
                                if (datasrc.length > 0) {
                                    var newIndex = Math.min(index, datasrc.length - 1);
                                    piclist.winControl.selection.set(newIndex);
                                } else {
                                    tiletable.clear && tiletable.clear();
                                }

                            })
                        );
                        dialog.commands.append(
                            new Windows.UI.Popups.UICommand(res.getString("TileSet.Item.Cancel").value)
                        );
                        dialog.defaultCommandIndex = 0;
                        dialog.cancelCommandIndex = 1;
                        dialog.showAsync();
                    });
                };

                piclist.winControl.itemTemplate = function(item) {
                    var template = document.getElementById("image-itemtemplate");
                    var retel = template.winControl.renderItem(item);
                    var ele = retel.element._value;
                    if (!previewImage) ele.querySelector(".image-item").classList.add("noimg");
                    else ele.querySelector(".image-item").classList.remove("noimg");
                    var imge = ele.querySelector("img");
                    imge.onload = function() {
                        imge.style.opacity = 1;
                    }
                    if (imge.complete) imge.style.opacity = 1;
                    item.then(function(item) {
                        var img = new Image();
                        img.onload = function(e) {
                            var resizeEvent = function() {
                                var ratio = img.naturalWidth / img.naturalHeight;
                                var pw = imge.parentNode.getBoundingClientRect().width;
                                var ph = imge.parentNode.getBoundingClientRect().height;
                                var pr = pw / ph;
                                if (ratio > pr) {
                                    imge.height = ph;
                                    imge.width = ph * ratio;
                                } else if (ratio == pr) {
                                    imge.width = pw;
                                    imge.height = ph;
                                } else {
                                    imge.width = pw;
                                    imge.height = pw / ratio;
                                }
                            }
                            dm.observe(imge.parentNode, dt.resize, resizeEvent);
                            resizeEvent();
                        };
                        var file = "";
                        try {
                            file = item.data.path;
                        } catch (e) {}
                        if (previewImage) {
                            getUrlFromFilePath(file).then(function(url) {
                                if (item.data.url == url) return;
                                if (imge.getAttribute("src") == url) return;
                                imge.src = img.src = url;
                                //item.data.url = url;
                            });
                        }
                    })
                    ele.oncontextmenu = function(ev) {
                        ev.preventDefault();
                        ev.stopPropagation();
                        var listView = piclist.winControl;
                        var index = listView.indexOfElement(ele);
                        if (index < 0) return;
                        listView.selection.set(index);
                        imgMenu._currentIndex = index;
                        document.getElementById("tileset-mcmd-moveup").winControl.disabled = (index <= 0);
                        document.getElementById("tileset-mcmd-movedown").winControl.disabled = (index >= datasrc.length - 1);
                        imgMenu.show(this, "top");
                    };
                    return retel;
                };
                var imgMenuEl = document.getElementById("tileset-imgitemmenu");
                var imgMenu = imgMenuEl.winControl;
                document.getElementById("tileset-mcmd-copy").winControl.onclick = function() {
                    var index = imgMenu._currentIndex;
                    if (index == null) return;
                    var oldItem = datasrc.getAt(index);
                    var copy = new ImageItemInfo(oldItem.path, oldItem.scale, oldItem.offset);
                    copy.url = oldItem.url;
                    datasrc.splice(index + 1, 0, copy);
                    piclist.winControl.selection.set(index + 1);
                };
                document.getElementById("tileset-mcmd-remove").winControl.onclick = function() {
                    var index = imgMenu._currentIndex;
                    if (index == null) return;
                    var item = datasrc.getAt(index);
                    var filepath = item.path;
                    var dialog = new Windows.UI.Popups.MessageDialog(
                        (res.getString("TileSet.RemoveTip.Text").value || "").replace("{0}", filepath),
                        res.getString("TileSet.RemoveTip.Title").value
                    );
                    dialog.commands.append(
                        new Windows.UI.Popups.UICommand(res.getString("TileSet.Item.Continue").value, function() {
                            datasrc.splice(index, 1);
                            if (datasrc.length > 0) {
                                var newIndex = Math.min(index, datasrc.length - 1);
                                piclist.winControl.selection.set(newIndex);
                            } else {
                                tiletable.clear && tiletable.clear();
                            }
                        })
                    );
                    dialog.commands.append(
                        new Windows.UI.Popups.UICommand(res.getString("TileSet.Item.Cancel").value)
                    );
                    dialog.defaultCommandIndex = 0;
                    dialog.cancelCommandIndex = 1;
                    dialog.showAsync();
                };
                document.getElementById("tileset-mcmd-moveup").winControl.onclick = function() {
                    var index = imgMenu._currentIndex;
                    if (index == null || index <= 0) return;

                    var item = datasrc.getAt(index);
                    datasrc.splice(index, 1);
                    datasrc.splice(index - 1, 0, item);
                    piclist.winControl.selection.set(index - 1);
                };
                document.getElementById("tileset-mcmd-movedown").winControl.onclick = function() {
                    var index = imgMenu._currentIndex;
                    if (index == null || index >= datasrc.length - 1) return;
                    var item = datasrc.getAt(index);
                    datasrc.splice(index, 1);
                    datasrc.splice(index + 1, 0, item);
                    piclist.winControl.selection.set(index + 1);
                };
                document.getElementById("tileset-mcmd-addbefore").winControl.onclick = function() {
                    showLoading();
                    var index = imgMenu._currentIndex;
                    if (index == null) {
                        hideLoading();
                        return;
                    }
                    pickImagesSupported().then(function(files) {
                        if (!files || files.length === 0) {
                            hideLoading();
                            return;
                        }
                        var insertIndex = index;
                        files.forEach(function(file, i) {
                            var item = new ImageItemInfo(file.path, null, null);
                            datasrc.splice(insertIndex + i, 0, item);
                        });
                        piclist.winControl.selection.set(insertIndex);
                        showTip(res.getString("TileSet.Status.AddFiles").value.replace("{0}", files.length), "normal");
                        hideLoading();
                    }, hideLoading);
                };
                document.getElementById("tileset-mcmd-addafter").winControl.onclick = function() {
                    showLoading();
                    var index = imgMenu._currentIndex;
                    if (index == null) {
                        hideLoading();
                        return;
                    }
                    pickImagesSupported().then(function(files) {
                        if (!files || files.length === 0) {
                            hideLoading();
                            return;
                        }
                        var insertIndex = index + 1;
                        files.forEach(function(file, i) {
                            var item = new ImageItemInfo(file.path, null, null);
                            datasrc.splice(insertIndex + i, 0, item);
                        });
                        showTip(res.getString("TileSet.Status.AddFiles").value.replace("{0}", files.length), "normal");
                        piclist.winControl.selection.set(insertIndex);
                        hideLoading();
                    }, hideLoading);
                };
                imgMenu.addEventListener("beforeshow", function() {
                    var index = imgMenu._currentIndex;
                    if (index == null) return;
                    document.getElementById("tileset-mcmd-moveup").winControl.disabled = (index <= 0);
                    document.getElementById("tileset-mcmd-movedown").winControl.disabled = (index >= datasrc.length - 1);
                    document.getElementById("tileset-mcmd-addbefore").winControl.disabled = (index == null);
                    document.getElementById("tileset-mcmd-addafter").winControl.disabled = (index == null);
                });

                var willSaveChanges = false;
                var lastAutoSaveIsCompleted = false;
                var willCompleteCloseAutoSave = false;
                var elderRowCount = 0;
                var elderColumnCount = 0;
                var elderTilesSize = [];
                savebtn.onclick = function (e) {
                	var askdlg = new Windows.UI.Popups.MessageDialog(
						res.getString("TileSet.Ask.Save").value,
						res.getString("TileSet.Ask.Save.Title").value
					);
                	askdlg.commands.append(new Windows.UI.Popups.UICommand(
						res.getString ("TileSet.Item.Save").value,
						function () {
							showLoading();
							lastAutoSaveIsCompleted = false;
							willSaveChanges = true;
							var pp = Gallery.ProcessingProject.create ();
							var ppid = pp.id;
							return new Promise(function (c, e) {
								if (datasrc.length <= 0) {
									if (e) e(res.getString("TileSet.Error.NoneImages").value);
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
									for (var i = 0; i < datasrc.length; i++) {
										var item = datasrc.getAt(i);
										if (item.offset == null || item.scale <= 0) {
											try {
												piclist.winControl.selection.set(i);
												piclist.winControl.ensureVisible(i);
											} catch (e) {}
											if (e) e(new Error(res.getString("TileSet.Error.ItemCheckedFailed").value));
											return;
										}
									}
									if (c) c();
								});
							}).then(function () {
								Color.parse(colorinput.value);
								showLoading(res.getString("TileSet.Status.CheckingAllImages").value);
								return checkImageListFromPath(datasrc, function (path, index) {
									if (parseInt(rowrange.value) != parseInt(elderRowCount) ||
										parseInt(colrange.value) != parseInt(elderColumnCount))
										return false;
									var nowTilesSize = tiletable.tileDatas;
									if (nowTilesSize && !elderTilesSize || !nowTilesSize && elderTilesSize) return false;
									if (nowTilesSize.length != elderTilesSize.length) return false;
									for (var i = 0; i < elderTilesSize.length; i++) {
										/// <var name="col" type="Array" />
										var col = elderTilesSize[i];
										/// <var name="ncol" type="Array" />
										var ncol = nowTilesSize[i];
										if (col.length != ncol.length) return false;
										for (var j = 0; j < col.length; j++) {
											/// <var name="eldersize" type="string" />
											var eldersize = col[j] || "none";
											/// <var name="nowsize" type="string" />
											var nowsize = ncol[j] || "none";
											if (eldersize.trim().toLowerCase() == nowsize.trim().toLowerCase()) continue;
											else return false;
										}
									}
									return true;
								}, parseInt (rowrange.value), parseInt(colrange.value)).then(null, null, function (prog) {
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
									var newProject = Gallery.Project.MultipleProject.create();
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
								var obj = {
									action: options.action,
									id: id,
									type: Gallery.ProjectType.multiple,
									backgroundColor: colorinput.value,
									cycleDelay: parseInt(cycledelay.value),
									row: rowrange.value,
									column: colrange.value,
									tilesSize: tiletable.tileDatas,
									imageList: (function () {
										var ret = [];
										datasrc.forEach(function (item) {
											ret.push({
												path: item.path,
												scale: item.scale,
												offset: item.offset,
												tiles: item.tiles
											});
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
									currentTile: { x: 0, y: 0 }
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
							}).done (function () {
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
                var backbtn = document.getElementById("tileset-backpage");
                backbtn.onclick = function() {
                    var msgdlg = Windows.UI.Popups.MessageDialog(res.getString("TileSet.Ask.NotSave").value, res.getString("TileSet.Ask.NotSave.Title").value);
                    msgdlg.commands.append(new Windows.UI.Popups.UICommand(res.getString("TileSet.Item.Back").value, function() {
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
                backbtn.disabled = !WinJS.Navigation.canGoBack;

                var autoSaveProjectId = 0;
                var autoSaveProject = null;
                var editProjectId = 0;
                var editProject = null;

                function buildAutoSaveContent(previousAction, projectId) {
                    var obj = {
                        action: "recover",
                        previousAction: previousAction,
                        projectId: projectId,
                        type: Gallery.ProjectType.multiple,
                        tileRows: rowrange.value,
                        tileColumns: colrange.value,
                        tileBackground: colorinput.value,
                        cycleDelay: cycledelay.value,
                        previewZoom: zoomrange.value,
                        centerDisplay: centerdisp.winControl.checked,
                        win10Mode: win10toggle.checked,
                        tileSizeDatas: tiletable.tileDatas,
                        imageList: datasrc._getArray(),
                        currentIndex: piclist.winControl.selection.getIndices(),
                        elder: {
                        	row: elderRowCount,
                        	column: elderColumnCount,
							tilessize: elderTilesSize
                        }
                    };
                    return obj;
                }
                function recoverAutoSaveContent(jsonObj) {
                    rowrange.value = jsonObj.tileRows;
                    colrange.value = jsonObj.tileColumns;
                    colorinput.value = jsonObj.tileBackground;
                    cycledelay.value = jsonObj.cycleDelay;
                    zoomrange.value = jsonObj.previewZoom;
                    centerdisp.winControl.checked = jsonObj.centerDisplay;
                    win10toggle.checked = jsonObj.win10Mode;
                    triggerChange(rowrange);
                    triggerChange(colrange);
                    triggerChange(colorinput);
                    triggerChange(cycledelay);
                    triggerChange(zoomrange);
                    triggerChange(centerdisp);
                    triggerChange(win10toggle);
                    tiletable.setTilesSize(tiletable.tileDatas);
                    datasrc = new WinJS.Binding.List(jsonObj.imageList);
                    piclist.winControl.itemDataSource = datasrc.dataSource;
                    piclist.winControl.selection.set(jsonObj.currentIndex);
                	try {
                		piclist.winControl.ensureVisible(jsonObj.currentIndex);
                	} catch (e) { }
                    elderRowCount = jsonObj.elder.row;
                    elderColumnCount = jsonObj.elder.column;
                	elderTilesSize = jsonObj.elder.tilessize;
                }
                if (options === null || typeof options === "undefined") {
                    options = {
                        action: "new",
                        type: Gallery.ProjectType.multiple
                    };
                }
                switch (options.action) {
                    case "new":
                        (function() {
                            var counter = 0;
                            var limit = 10;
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
                            	} catch (e) { }
                            };
                            var tpm = Gallery.TempProjectManager;
                            tpm.create().then(function(tp) {
                                autoSaveProject = tp;
                                autoSaveProjectId = tp.id;
                                pageClass.autoSaveTimer = setTimeout(autoSaveHandler, 5000);
                                autoSaveHandler();
                            }, hideLoadingAndShowError);
                            elderRowCount = 0;
                            elderColumnCount = 0;
                            elderTilesSize = [];
                        })();
                        break;
                    case "edit":
                        (function() {
                            showLoading(res.getString("TileSet.Status.LoadingProject").value);
                            var pm = Gallery.ProjectManager;
                            editProjectId = options.id;
                            ExecutionLock.Foreground.acquire(5000).then(function () {
                            	return pm.getProject(editProjectId);
                            }).then(function (p) {
                            	editProject = p;
                            	colorinput.value = editProject.backgroundColor;
                            	rowrange.value = editProject.row;
                            	colrange.value = editProject.column;
                            	cycledelay.value = editProject.cycleDelay;
                            	triggerChange(colorinput);
                            	triggerChange(rowrange);
                            	triggerChange(colrange);
                            	triggerChange(cycledelay);
                            	tiletable.setTilesSize(editProject.tilesSize);
                            	elderRowCount = editProject.row;
                            	elderColumnCount = editProject.column;
                            	elderTilesSize = JSON.parse(JSON.stringify(editProject.tilesSize));
                            	return p.getImageManager();
                            }).then(function (imgmgr) {
                            	return imgmgr.forEach(function (item) {
                            		datasrc.push((function (i) {
                            			var imgitem = new ImageItemInfo(
                                            i.path,
                                            i.scale,
                                            i.offset
                                        );
                            			imgitem.tiles = i.datas;
                            			imgitem.elderData = JSON.parse(JSON.stringify(imgitem));
                            			return imgitem;
                            		})(item));
                            	});
                            }).then(function () {
                            	piclist.winControl.selection.set(0);
                            	hideLoading();
                            	var counter = 0;
                            	var limit = 10;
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
                        (function() {
                            showLoading(res.getString("TileSet.Status.RecoverEdited").value);
                            var tpm = Gallery.TempProjectManager;
                            var pm = Gallery.ProjectManager;
                            autoSaveProjectId = options.id;
                            ExecutionLock.Foreground.acquire(5000).then(function () {
                            	return tpm.open(autoSaveProjectId);
                            }).then(function(tp) {
                                autoSaveProject = tp;
                                return autoSaveProject.open();
                            }).then(function(tp) {
                                recoverAutoSaveContent(tp.datas);
                                options.action = tp.datas.previousAction;
                                options.id = tp.datas.projectId;
                                options.type = tp.datas.type;
                                options.isRecovered = true;
                                if (options.action == "edit") {
                                	editProjectId = tp.datas.projectId;
                                    return pm.getProject(editProjectId).then(function(p) {
                                        editProject = p;
                                    });
                                }
                            }).then(function() {
                                hideLoading();
                                var counter = 0;
                                var limit = 10;
                                var autoSaveHandler = function() {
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
                            }, hideLoadingAndShowError).done (function () {
                            	ExecutionLock.Foreground.release();
                            }, function () {
                            	ExecutionLock.Foreground.release();
                            });
                        })();
                        break;
                }
            });
        },

        unload: function() {
            // TODO: 响应导航到其他页。
        	removeAllCachedUrls();
        	if (this.autoSaveTimer) clearTimeout(this.autoSaveTimer);
        },

        updateLayout: function(element) {
            /// <param name="element" domElement="true" />

            // TODO: 响应布局的更改。
        },
    });
})();