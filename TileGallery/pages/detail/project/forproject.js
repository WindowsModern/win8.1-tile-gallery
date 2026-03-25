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
/// <reference path="/js/livetile.js" />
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
				/// <param name="item" type="Windows.UI.StartScreen.SecondaryTile" />
				if (item === void 0 || item === null) return Promise.as();
				else return new Promise(function (c) {
					nowCount++;
					if (wrt.UI.StartScreen.SecondaryTile.exists(item.tileId)) {
						try {
							item.updateAsync().done(function () {
								if (c) c();
							}, function (ex) {
								if (c) c();
							});
						} catch (ex) {
							//debugger;
							if (c) c();
						}
						return;
					}
					//var rect = btnback.getBoundingClientRect();
					item.requestCreateForSelectionAsync({
						x: 0,
						y: 0,
						width: 0,
						height: 0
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
	WinJS.UI.Pages.define("/pages/detail/project/forproject.html", {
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
			var projectName = document.getElementById("detail-name");
			var projectDesc = document.getElementById("detail-desc");
			var projectType = document.getElementById("detail-type");
			var projectBackColor = document.getElementById("detail-backcolor");
			var projectDelay = document.getElementById("detail-delay");
			var tileTableFrame = document.getElementById("detail-preview");
			var tileTableFrameWide = document.getElementById("detail-preview-wide");
			var tileTableFrameLarge = document.getElementById("detail-preview-large");
			var commandEditInfo = document.getElementById("detail-editinfo");
			var commandEditImages = document.getElementById("detail-editproject");
			var commandRepinTiles = document.getElementById("detail-repintiles");
			var projectInfoForm = document.getElementById("detail-projectinfo");
			var commandSaveInfo = document.getElementById("detail-saveinfo");
			var commandCancelInfo = document.getElementById("detail-cancelinfo");
			var commandDeleteProject = document.getElementById("detail-delproject");
			commandEditImages.style.display = "none";
			commandEditInfo.disabled =
				commandEditImages.disabled =
				commandRepinTiles.disabled =
				commandSaveInfo.disabled =
				commandCancelInfo.disabled =
				commandDeleteProject.disabled = true;
			var tileTableSrc = "/pages/tiletable/tiletable.html";
			var tileTable = null;
			var tileTableWide = null;
			var tileTableLarge = null;
			var previewChangeSwitch = document.getElementById("detail-previewchange");
			previewChangeSwitch.backButton = previewChangeSwitch.querySelector(".back");
			previewChangeSwitch.pageShow = previewChangeSwitch.querySelector(".showpage");
			previewChangeSwitch.forwardButton = previewChangeSwitch.querySelector(".forward");
			var sRowShowDispName = document.getElementById("detail-row-showdispname");
			var sRowForeColor = document.getElementById("detail-row-forecolor");
			var sRowShowBadge = document.getElementById("detail-row-showbadge");
			sRowForeColor.style.display = "none";
			sRowShowDispName.style.display = "none";
			sRowShowBadge.style.display = "none";
			var projShowDispNameE = document.getElementById("detail-showdispname");
			var projForeColorE = document.getElementById("detail-forecolor");
			var projShowBadgeE = document.getElementById("detail-showbadge");
			var projShowDispName = projShowDispNameE.winControl;
			var projForeColor = projForeColorE.winControl;
			var projShowBadge = projShowBadgeE.winControl;
			WinJS.Promise.join([
				ExecutionLock.Foreground.acquire (500),
				new Promise(function (c) {
					tileTableFrame.onload = function () {
						var tiletable = this.contentWindow.tileTableComponent;
						this.contentDocument.body.style.backgroundColor = "transparent";
						this.tileTable = tiletable;
						tiletable.setCenterDisplay(false);
						tiletable.changeBackgroundColor('white');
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
				return Gallery.Project.open(options.id);
			}).then(function (proj) {
				detailId.textContent = "{0} ({1})".format (proj.id, new Date(parseInt(proj.id)).toLocaleString());
				detailId.title = new Date(parseInt(proj.id)).toLocaleString();
				projectName.textContent = proj.name;
				projectDesc.textContent = proj.description;
				projectBackColor.textContent = proj.backgroundColor;
				projectDelay.textContent = proj.cycleDelay;
				tileTable = tileTableFrame.contentWindow.tileTableComponent;
				tileTableWide = tileTableFrameWide.contentWindow.tileTableComponent;
				tileTableLarge = tileTableFrameLarge.contentWindow.tileTableComponent;
				switch (proj.type) {
					case Gallery.ProjectType.multiple: {
						projectType.textContent = sres("Manager.Project.Type.Multiple");
						tileTableFrameWide.style.display = "none";
						tileTableFrameLarge.style.display = "none";
						tileTable.setSize(proj.column, proj.row);
						tileTable.setTilesSize(proj.tilesSize);
						tileTableFrame.width = tileTable.getForeWidth();
						tileTableFrame.height = tileTable.getForeHeight();
						/** @type{Gallery.ImageManager} */
						var imgmgr = proj.getImageManager();
						var len = 0;
						imgmgr.length().then(function (length) {
							len = length;
							var index = 0;
							if (len <= 0) {
								previewChangeSwitch.pageShow.textContent = "0/0";
								return;
							}
							var switchPreview = function (i) {
								index = i;
								previewChangeSwitch.pageShow.textContent = "{0}/{1}".format(i + 1, len);
								return imgmgr.at(i).then(function (item) {
									tileTable.setTilesImages(item.datas);
								});
							}
							switchPreview(index);
							previewChangeSwitch.backButton.onclick = function () {
								if (index - 1 < 0) index = length;
								index = index - 1;
								switchPreview(index);;
							};
							previewChangeSwitch.forwardButton.onclick = function () {
								if (index + 1 >= length) index = -1;
								index = index + 1;
								switchPreview(index);
							};
							previewChangeSwitch.pageShow.ondblclick = function () {
								var span = this;
								var current = index + 1;
								var input = document.createElement("input");
								input.type = "number";
								input.min = 1;
								input.max = len;
								input.value = current;
								input.style.width = "50px";
								input.style.textAlign = "center";
								span.textContent = "";
								span.appendChild(input);
								input.focus();
								input.select();
								function finish() {
									var val = parseInt(input.value, 10);
									if (!isNaN(val) && val >= 1 && val <= len) {
										switchPreview(val - 1);
									} else {
										switchPreview(index); // 保持原来页码
									}
									input.removeNode(true);
								}
								input.onblur = finish;
								input.onkeydown = function (e) {
									if (e.key === "Enter") finish();
									if (e.key === "Escape") { // ESC 放弃修改
										span.removeChild(input);
										input.removeNode(true);
									}
								};
							};
							Gallery.TilePollManager.get(proj.id).then(function (item) {
								if (item) {
									switchPreview(item.index);
								}
							});
						});
						commandEditInfo.disabled =
							commandEditImages.disabled =
							commandDeleteProject.disabled =
							commandRepinTiles.disabled = false;
						commandEditInfo.onclick = function () {
							commandEditInfo.disabled =
							commandEditImages.disabled =
							commandDeleteProject.disabled =
							commandRepinTiles.disabled = true;
							commandSaveInfo.disabled =
							commandCancelInfo.disabled = false;
							projectInfoForm.classList.add("edit");
							var dds = projectInfoForm.querySelectorAll("dd");
							for (var i = 0; i < dds.length; i++) {
								var dd = dds[i];
								var display = dd.querySelector(".display");
								var editor = dd.querySelector(".edit");
								if (!editor) continue;
								switch (editor.tagName.trim().toLowerCase()) {
									case "input":
									case "textarea":
									case "select":
										editor.value = display.textContent;
								}
							}
						};
						commandSaveInfo.onclick = function () {
							try {
								var colorInput = document.getElementById("detail-edit-backgroundcolor");
								Color.parse(colorInput.value);
								showLoading(sres ("Manager.Loading.Saving"));
								var dds = projectInfoForm.querySelectorAll("dd");
								for (var i = 0; i < dds.length; i++) {
									var dd = dds[i];
									var display = dd.querySelector(".display");
									var editor = dd.querySelector(".edit");
									if (!editor) continue;
									switch (editor.tagName.trim().toLowerCase()) {
										case "input":
										case "textarea":
										case "select":
											if (editor.hasAttribute("name")) {
												proj[editor.name] = editor.value;
												display.textContent = editor.value;
											}
									}
								}
								proj.save().then(function () {
									commandEditInfo.disabled =
								commandEditImages.disabled =
								commandDeleteProject.disabled =
								commandRepinTiles.disabled = false;
									commandSaveInfo.disabled =
									commandCancelInfo.disabled = true;
									projectInfoForm.classList.remove("edit");
									hideLoading();
									showTip(sres("Manager.Tip.Saved"), "normal");
								}, function (ex) {
									commandEditInfo.disabled =
								commandEditImages.disabled =
								commandDeleteProject.disabled =
								commandRepinTiles.disabled = false;
									commandSaveInfo.disabled =
									commandCancelInfo.disabled = true;
									projectInfoForm.classList.remove("edit");
									hideLoadingAndShowError(ex);
								});
							} catch (ex) { hideLoadingAndShowError(ex);}
						};
						commandCancelInfo.onclick = function () {
							commandEditInfo.disabled =
							commandEditImages.disabled =
							commandDeleteProject.disabled =
							commandRepinTiles.disabled = false;
							commandSaveInfo.disabled =
							commandCancelInfo.disabled = true;
							projectInfoForm.classList.remove("edit");
						}
						commandEditImages.onclick = function () {
							parent.WinJS.Navigation.navigate("/pages/tileset/tileset.html", {
								action: "edit",
								id: proj.id
							});
						};
						commandRepinTiles.onclick = function () {
							showLoading(sres("Manager.Loading.Pinning"));
							var imgmgr = proj.getImageManager();
							/** @type {Gallery.TileManager} */
							var tilemgr = proj.getTileManager();
							var len = 0;
							imgmgr.length().then(function (length) {
								var index = 0;
								return Gallery.TilePollManager.get(proj.id).then(function (item) {
									if (item) index = item.index;
									return Promise.as(index);
								});
							}).then(function (index) {
								return imgmgr.at(index);
							}).then(function (imgitem) {
								return tilemgr.open().then(function () {
									var tileids = tilemgr.datas;
									var matrix = buildMatrix(tileids.length, (function () {
										try { return tileids[0].length; } catch (e) { return 0 };
									})(), void 0);
									for (var i = 0; i < matrix.length; i++) {
										var col = matrix[i];
										for (var j = 0; j < matrix.length; j++) {
											if (!tileids[i][j]) continue;
											var initSize = wrt.UI.StartScreen.TileSize.square150x150;
											try {
												var keys = Object.keys (imgitem.datas [0]);
												if (keys.indexOf(g.TileSize.wide) >= 0 || keys.indexOf (g.TileSize.large) >= 0) {
													initSize = wrt.UI.StartScreen.TileSize.wide310x150;
												}
											} catch (e) {}
											var st = null;
											matrix[i][j] = st = new wrt.UI.StartScreen.SecondaryTile(
												tileids[i][j],
												"z TileGallery" + ((proj.name || "").length > 0 ? (" - " + proj.name.trim()) : ""),
												"id={0}".format (proj.id),
												new Windows.Foundation.Uri("ms-appx:///Assets/MediumTile.png"),
												initSize
											);
											var color = Color.parse(proj.backgroundColor).toWinColor();
											st.backgroundColor = color;
											st.lockScreenBadgeLogo = new wrt.Foundation.Uri("ms-appx:///Assets/Badge.png");
											st.lockScreenDisplayBadgeAndTileText = false;
											var ve = st.visualElements;
											ve.showNameOnSquare150x150Logo = false;
											ve.showNameOnSquare310x310Logo = false;
											ve.showNameOnWide310x150Logo = false;
											ve.backgroundColor = color;
											ve.square30x30Logo = new wrt.Foundation.Uri("ms-appx:///Assets/AppIcon.png");
											st.roamingEnabled = true;
											var img = imgitem.datas[i][j];
											var supportSizes = Object.keys(img);
											supportSizes.forEach(function (sz) {
												var member = img[sz];
												switch (sz) {
													case g.TileSize.large:
														ve.square310x310Logo = new wrt.Foundation.Uri(member.url);
														break;
													case g.TileSize.wide:
														ve.wide310x150Logo = new wrt.Foundation.Uri(member.url);
														break;
													case g.TileSize.medium:
														ve.square70x70Logo = ve.square150x150Logo =
															new wrt.Foundation.Uri(member.url);
														break;
												}
											});
											if (supportSizes.indexOf(Gallery.TileSize.wide) === -1) {
												ve.wide310x150Logo = new wrt.Foundation.Uri("ms-appx:///Assets/WideTile.png");
												ve.showNameOnWide310x150Logo = true;
											}
											if (supportSizes.indexOf(Gallery.TileSize.large) === -1) {
												ve.square310x310Logo = new wrt.Foundation.Uri("ms-appx:///Assets/LargeTile.png");
												ve.showNameOnSquare310x310Logo = true;
											}
										}
									}
									return pinSecondaryTiles(matrix).then (null, null, function (progress) {
										setLoadingText(sres("Manager.Loading.Pinning.WithProgress").format(progress.curr, progress.total));
									});
								})
							}).then(function () {
								hideLoading();
							}, hideLoadingAndShowError);
						};
						commandDeleteProject.onclick = function () {
							var askdlg = new wrt.UI.Popups.MessageDialog(
								sres ("Manager.Ask.Project.Delete").format(
									proj.id,
									new Date (parseInt (proj.id)).toLocaleString ()
								),
								sres ("Manager.Ask.Project.Delete.Title")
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
									DetailPageRegister.hide();
									showLoading(sres ("Manager.Loading.Deleting"));
									g.ProjectManager.removeProject(
										proj.id
									).then(function () {
										hideLoading();
										ManagerParent.Projects.load();
									}, function (ex) {
										ManagerParent.Projects.load();
										ManagerParent.hideLoadingAndShowError(ex);
									}, function (prog) {
										ManagerParent.Loading.setText(
											sres ("Manager.Loading.Deleting.WithProgress").format(
												parseInt(prog.value * 100)
											)
										);
									});
								}
							});
						};
					} break;
					case Gallery.ProjectType.single: {
						/// <param name="proj" type="Gallery.Project.SingleProject" />
						sRowForeColor.style.display = "";
						sRowShowDispName.style.display = "";
						sRowShowBadge.style.display = "";
						projShowDispName.disabled = true;
						projForeColor.labelOn = sres("TileSet.Item.Dark");
						projForeColor.labelOff = sres("TileSet.Item.Light");
						projForeColor.disabled = true;
						projShowBadge.disabled = true;
						projectType.textContent = sres ("Manager.Project.Type.Single");
						tileTableFrameWide.style.display = "";
						tileTableFrameLarge.style.display = "";
						tileTable.setSize(1, 1);
						tileTable.setTilesSize([["medium"]]);
						tileTableFrame.width = tileTable.getForeWidth();
						tileTableFrame.height = tileTable.getForeHeight();
						projShowDispName.checked = proj.showDisplayName;
						projForeColor.checked = proj.foregroundText;
						projShowBadge.checked = proj.showBadge;
						/** @type{Gallery.ImageManager} */
						var imgmgr = proj.getImageManager();
						var len = 0;
						imgmgr.length().then(function (length) {
							len = length;
							var index = 0;
							if (len <= 0) {
								previewChangeSwitch.pageShow.textContent = "0/0";
								return;
							}
							var switchPreview = function (i) {
								index = i;
								previewChangeSwitch.pageShow.textContent = "{0}/{1}".format(i + 1, len);
								return imgmgr.at(i).then(function (item) {
									tileTable.setTileImage(0, 0, item.tiles.medium.url);
									tileTableWide.setTileImage(0, 0, item.tiles.wide.url);
									tileTableLarge.setTileImage(0, 0, item.tiles.large.url);
								});
							}
							switchPreview(index);
							previewChangeSwitch.backButton.onclick = function () {
								if (index - 1 < 0) index = length;
								index = index - 1;
								switchPreview(index);;
							};
							previewChangeSwitch.forwardButton.onclick = function () {
								if (index + 1 >= length) index = -1;
								index = index + 1;
								switchPreview(index);
							};
							previewChangeSwitch.pageShow.ondblclick = function () {
								var span = this;
								var current = index + 1;
								var input = document.createElement("input");
								input.type = "number";
								input.min = 1;
								input.max = len;
								input.value = current;
								input.style.width = "50px";
								input.style.textAlign = "center";
								span.textContent = "";
								span.appendChild(input);
								input.focus();
								input.select();
								function finish() {
									var val = parseInt(input.value, 10);
									if (!isNaN(val) && val >= 1 && val <= len) {
										switchPreview(val - 1);
									} else {
										switchPreview(index); // 保持原来页码
									}
									input.removeNode(true);
								}
								input.onblur = finish;
								input.onkeydown = function (e) {
									if (e.key === "Enter") finish();
									if (e.key === "Escape") { // ESC 放弃修改
										span.removeChild(input);
										input.removeNode(true);
									}
								};
							};
							Gallery.TilePollManager.get(proj.id).then(function (item) {
								if (item) {
									switchPreview(item.index);
								}
							});
						});
						commandEditInfo.disabled =
							commandEditImages.disabled =
							commandDeleteProject.disabled =
							commandRepinTiles.disabled = false;
						commandEditInfo.onclick = function () {
							commandEditInfo.disabled =
							commandEditImages.disabled =
							commandDeleteProject.disabled =
							commandRepinTiles.disabled = true;
							commandSaveInfo.disabled =
							commandCancelInfo.disabled = false;
							projectInfoForm.classList.add("edit");
							var dds = projectInfoForm.querySelectorAll("dd");
							for (var i = 0; i < dds.length; i++) {
								var dd = dds[i];
								var display = dd.querySelector(".display");
								var editor = dd.querySelector(".edit");
								if (!display || !editor) continue;
								switch (editor.tagName.trim().toLowerCase()) {
									case "input":
									case "textarea":
									case "select":
										editor.value = display.textContent;
								}
							}
							projShowDispName.disabled = false;
							projForeColor.disabled = false;
							projShowBadge.disabled = false;
						};
						commandSaveInfo.onclick = function () {
							try {
								projShowDispName.disabled = true;
								projForeColor.disabled = true;
								projShowBadge.disabled = true;
								var colorInput = document.getElementById("detail-edit-backgroundcolor");
								Color.parse(colorInput.value);
								showLoading(sres("Manager.Loading.Saving"));
								var dds = projectInfoForm.querySelectorAll("dd");
								for (var i = 0; i < dds.length; i++) {
									var dd = dds[i];
									var display = dd.querySelector(".display");
									var editor = dd.querySelector(".edit");
									if (!display || !editor) continue;
									switch (editor.tagName.trim().toLowerCase()) {
										case "input":
										case "textarea":
										case "select":
											if (editor.hasAttribute("name")) {
												proj[editor.name] = editor.value;
												display.textContent = editor.value;
											}
									}
								}
								proj.showDisplayName = projShowDispName.checked;
								proj.foregroundText = projForeColor.checked;
								proj.showBadge = projShowBadge.checked;
								proj.save().then(function () {
									commandEditInfo.disabled =
										commandEditImages.disabled =
										commandDeleteProject.disabled =
										commandRepinTiles.disabled = false;
									commandSaveInfo.disabled =
									commandCancelInfo.disabled = true;
									projectInfoForm.classList.remove("edit");
									hideLoading();
									showTip(sres("Manager.Tip.Saved"), "normal");
								}, function (ex) {
									commandEditInfo.disabled =
										commandEditImages.disabled =
										commandDeleteProject.disabled =
										commandRepinTiles.disabled = false;
									commandSaveInfo.disabled =
									commandCancelInfo.disabled = true;
									projectInfoForm.classList.remove("edit");
									hideLoadingAndShowError(ex);
									projShowDispName.checked = proj.showDisplayName;
									projForeColor.checked = proj.foregroundText;
									projShowBadge.checked = proj.showBadge;
								});
							} catch (ex) { hideLoadingAndShowError(ex); }
						};
						commandCancelInfo.onclick = function () {
							commandEditInfo.disabled =
							commandEditImages.disabled =
							commandDeleteProject.disabled =
							commandRepinTiles.disabled = false;
							commandSaveInfo.disabled =
							commandCancelInfo.disabled = true;
							projectInfoForm.classList.remove("edit");
						}
						commandEditImages.onclick = function () {
							parent.WinJS.Navigation.navigate("/pages/singletile/singletile.html", {
								action: "edit",
								id: proj.id
							});
						};
						commandRepinTiles.onclick = function () {
							showLoading(sres("Manager.Loading.Pinning"));
							var imgmgr = proj.getImageManager();
							/** @type {Gallery.TileManager} */
							var tilemgr = proj.getTileManager();
							var len = 0;
							var nowindex = 0;
							imgmgr.length().then(function (length) {
								var index = 0;
								return Gallery.TilePollManager.get(proj.id).then(function (item) {
									if (item) index = item.index;
									return Promise.as(index);
								});
							}).then(function (index) {
								nowindex = index;
								return imgmgr.at(index);
							}).then(function (imgitem) {
								/// <param name="imgitem" type="Gallery.ImageItemSingle" />
								return tilemgr.open().then(function () {
									var tileid = (tilemgr.datas || "").toString ();
									var st = null;
									st = new wrt.UI.StartScreen.SecondaryTile(
										tileid,
										(proj.name || ""),
										"id={0}".format(proj.id),
										new Windows.Foundation.Uri("ms-appx:///Assets/MediumTile.png"),
										wrt.UI.StartScreen.TileSize.square150x150
									);
									var color = Color.parse(proj.backgroundColor).toWinColor();
									st.backgroundColor = color;
									if (!proj.showBadge) {
										st.lockScreenBadgeLogo = new wrt.Foundation.Uri("ms-appx:///images/blanksmall.png");
									} else {
										st.lockScreenBadgeLogo = new wrt.Foundation.Uri("ms-appx:///Assets/Badge.png");
									}
									st.lockScreenDisplayBadgeAndTileText = false;
									var ve = st.visualElements;
									ve.showNameOnSquare150x150Logo = proj.showDisplayName;
									ve.showNameOnSquare310x310Logo = proj.showDisplayName;
									ve.showNameOnWide310x150Logo = proj.showDisplayName;
									ve.backgroundColor = color;
									ve.square30x30Logo = new wrt.Foundation.Uri("ms-appx:///Assets/AppIcon.png");
									st.roamingEnabled = true;
									ve.square70x70Logo = ve.square150x150Logo =
										new wrt.Foundation.Uri(imgitem.tiles.medium.url);
									ve.wide310x150Logo = new wrt.Foundation.Uri(imgitem.tiles.wide.url);
									ve.square310x310Logo = new wrt.Foundation.Uri(imgitem.tiles.large.url);
									var fe = wrt.UI.StartScreen.ForegroundText;
									ve.foregroundText = (proj.foregroundText ? fe.dark : fe.light);
									return pinSecondaryTiles([[st]]).then(null, null, function (progress) {
										setLoadingText(sres("Manager.Loading.Pinning.WithProgress").format(progress.curr, progress.total));
										if (progress.ispin) {
											var ltmgr = wrt.UI.Notifications.TileUpdateManager.createTileUpdaterForSecondaryTile(st.tileId);
											ltmgr.enableNotificationQueue(true);
											ltmgr.enableNotificationQueueForSquare150x150(true);
											ltmgr.enableNotificationQueueForSquare310x310(true);
											ltmgr.enableNotificationQueueForWide310x150(true);
											return imgmgr.getRange(nowindex, 5, true).then(function (arr) {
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
														template.images[0] = imgitem.tiles[k].url;
														template.alts[0] = "Tile Gallery Image Index " + index;
														if (proj.showBadge) {
															template.branding = LiveTile.TileBranding.logo;
														} else if (proj.showDisplayName) {
															template.branding = LiveTile.TileBranding.name;
														} else {
															template.branding = LiveTile.TileBranding.none;
														}
														binding.tiles.push(template);
													});
													tilebindings.push(binding);
												});
												tilebindings.forEach(function (tb) {
													/// <param name="tb" type="LiveTile.TileBinding" />
													ltmgr.update(new wrt.UI.Notifications.TileNotification(tb.getXml()));
												});
											});
										}
									});
								})
							}).then(function () {
								hideLoading();
							}, hideLoadingAndShowError);
						};
						commandDeleteProject.onclick = function () {
							var askdlg = new wrt.UI.Popups.MessageDialog(
								sres("Manager.Ask.Project.Delete").format(
									proj.id,
									new Date(parseInt(proj.id)).toLocaleString()
								),
								sres("Manager.Ask.Project.Delete.Title")
							);
							askdlg.commands.append(new wrt.UI.Popups.UICommand(
								sres("Manager.Item.OK"), null, "yes"
							));
							askdlg.commands.append(new wrt.UI.Popups.UICommand(
								sres("Manager.Item.Cancel"), null, "cancel"
							));
							askdlg.cancelCommandIndex = 1;
							askdlg.defaultCommandIndex = 1;
							askdlg.showAsync().then(function (item) {
								if (item.id == "yes") {
									DetailPageRegister.hide();
									showLoading(sres("Manager.Loading.Deleting"));
									g.ProjectManager.removeProject(
										proj.id
									).then(function () {
										hideLoading();
										ManagerParent.Projects.load();
									}, function (ex) {
										ManagerParent.Projects.load();
										ManagerParent.hideLoadingAndShowError(ex);
									}, function (prog) {
										ManagerParent.Loading.setText(
											sres("Manager.Loading.Deleting.WithProgress").format(
												parseInt(prog.value * 100)
											)
										);
									});
								}
							});
						};
					} break;
				}
				if (proj.isProcessing()) {
					commandEditInfo.disabled =
						commandEditImages.disabled =
						commandRepinTiles.disabled =
						commandSaveInfo.disabled =
						commandCancelInfo.disabled =
						commandDeleteProject.disabled = true;
					previewChangeSwitch.disabled =
						previewChangeSwitch.backButton.disabled =
						previewChangeSwitch.forwardButton.disabled =
						previewChangeSwitch.pageShow.disabled = true;
					document.getElementById("detail-showisprocessing").style.display = "";
				}
			}).then (function () {
				return ExecutionLock.Foreground.release();
			}, function () {
				return ExecutionLock.Foreground.release();
			});
		},
		unload: function () {
			// TODO: 响应导航到其他页。
			DetailPageRegister.hide();
			if (timer) clearTimeout(timer);
			if (timer2) clearTimeout(timer2);
		},

		updateLayout: function (element) {
			/// <param name="element" domElement="true" />

			// TODO: 响应布局的更改。
		}
	});
})();
