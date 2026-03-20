/// <reference path="//Microsoft.WinJS.2.0/js/base.js" />
/// <reference path="//Microsoft.WinJS.2.0/js/ui.js" />
/// <reference path="/pages/tiletable/tiletable.js" />
/// <reference path="/js/project.js" />
(function () {
	"use strict";
	var res = WinJS.Resources;
	function getStringRes(resId) {
		return res.getString(resId).value;
	}
	String.prototype.format = function () {
		var args = arguments;
		return this.replace(/\{(\d+)\}/g, function (m, i) {
			return args[parseInt(i)];
		});
	};
	var toggleTimer = null;
	var timeoutTimer = null;
	var counterTimer = null;
	var reloadTimer = null;
	var projectChangePromise = null;
	function formatDuration(ms) {
		var totalSeconds = Math.floor(ms / 1000);

		var h = Math.floor(totalSeconds / 3600);
		var m = Math.floor((totalSeconds % 3600) / 60);
		var s = totalSeconds % 60;

		// WinRT 获取当前首选语言
		var locale = "en"; // 默认英文
		try {
			if (Windows && Windows.Globalization && Windows.Globalization.ApplicationLanguages) {
				var langs = Windows.Globalization.ApplicationLanguages.languages;
				if (langs && langs.length > 0) {
					var lang = langs[0].toLowerCase();
					if (lang.indexOf("zh") === 0) {
						locale = "zh";
					} else {
						locale = "en";
					}
				}
			}
		} catch (e) {
			locale = "en";
		}

		var dict = {
			zh: {
				hour: " 小时 ",
				minute_full: " 分钟 ",
				minute_short: " 分 ",
				second: " 秒 "
			},
			en: {
				hour: "h",
				minute_full: " min",
				minute_short: "m",
				second: "s"
			}
		};

		var t = dict[locale];

		var parts = [];

		if (h > 0) {
			parts.push(h + t.hour);
		}

		if (m > 0) {
			if (h === 0 && s === 0) {
				parts.push(m + t.minute_full);
			} else {
				parts.push(m + t.minute_short);
			}
		}

		if (s > 0 || parts.length === 0) {
			parts.push(s + t.second);
		}

		return parts.join("").trim();
	}
	/**
	 * 将任意输入转换为毫秒时间戳。
	 * 内部辅助函数，若无法转换则返回 NaN。
	 *
	 * @param {*} value - 要转换的值
	 * @returns {number} 毫秒时间戳，或 NaN（如果转换失败）
	 * @private
	 */
	function toMillis(value) {
		if (value instanceof Date) {
			return value.getTime();
		}
		if (typeof value === 'number') {
			// 假设数字已经是毫秒时间戳
			return value;
		}
		if (typeof value === 'string') {
			const parsed = Date.parse(value);
			return isNaN(parsed) ? NaN : parsed;
		}
		// 其他类型无法转换
		return NaN;
	}
	/**
	 * 计算两个时间点之间的分钟差值（可为小数）。
	 * 支持多种输入类型：Date 对象、数字时间戳（毫秒）、符合日期格式的字符串。
	 * 如果任一输入无法转换为有效日期，则返回 NaN。
	 *
	 * @param {Date|number|string} date1 - 第一个时间点，可以是：
	 *   - Date 对象
	 *   - 数字：Unix 时间戳（毫秒）
	 *   - 字符串：能被 Date.parse() 解析的日期字符串
	 * @param {Date|number|string} date2 - 第二个时间点，类型同上
	 * @returns {number} 两个时间点的分钟差值（可为负数，表示 date1 早于 date2），
	 *                   若任一输入无效则返回 NaN。
	 *
	 * @example
	 * // 使用 Date 对象
	 * const d1 = new Date('2023-01-01T12:00:00');
	 * const d2 = new Date('2023-01-01T12:30:00');
	 * minutesDiff(d1, d2); // 30
	 *
	 * @example
	 * // 使用时间戳（毫秒）
	 * const t1 = 1672574400000; // 2023-01-01 12:00:00 UTC
	 * const t2 = 1672576200000; // 2023-01-01 12:30:00 UTC
	 * minutesDiff(t1, t2); // 30
	 *
	 * @example
	 * // 使用字符串
	 * minutesDiff('2023-01-01T12:00:00', '2023-01-01T12:30:00'); // 30
	 *
	 * @example
	 * // 混合类型
	 * minutesDiff(new Date(), '2023-01-01T12:00:00');
	 */
	function minutesDiff(date1, date2) {
		// 将输入统一转换为毫秒时间戳
		const ms1 = toMillis(date1);
		const ms2 = toMillis(date2);

		// 若任一转换失败，返回 NaN
		if (isNaN(ms1) || isNaN(ms2)) {
			return NaN;
		}

		// 计算毫秒差并转换为分钟
		return (ms1 - ms2) / (1000 * 60);
	}
	WinJS.UI.Pages.define("/pages/home/home.html", {
		// 每当用户导航至该页面时都要调用此函数。它
		// 使用应用程序的数据填充页面元素。
		ready: function (element, options) {
			if (timeoutTimer) clearTimeout(timeoutTimer);
			if (toggleTimer) clearInterval(toggleTimer);
			if (counterTimer) clearInterval(counterTimer);
			if (reloadTimer) clearTimeout(reloadTimer);
			if (projectChangePromise) projectChangePromise.cancel();
			timeoutTimer = null;
			toggleTimer = null;
			counterTimer = null;
			reloadTimer = null;
			WinJS.Navigation.history.backStack.length = 0;
			WinJS.Navigation.history.forwardStack.length = 0;
			// TODO: 在此处初始化页面。
			WinJS.Resources.processAll().then(function () {
				var guidepart = document.getElementById("guide-part");
				var btncreatenew = document.getElementById("home-createnew");
				var btnmanage = document.getElementById("home-manageprojects");
				var recentProjectDisplay = document.getElementById("home-projectdisp");
				var recentProjectTitle = recentProjectDisplay.querySelector(".top span");
				var recentProjectTileUpdateTip = recentProjectDisplay.querySelector(".bottom span");
				var recentProjectTileImages = document.getElementById("project-tiledisplay");
				recentProjectTileImages.addEventListener("load", function () {
					var tileTable = recentProjectTileImages.contentWindow.tileTableComponent;
					/** @type {Gallery.Project.MultipleProject} */
					var recentProject = null;
					var tpm = Gallery.TilePollManager;
					var loadFunc = null;
					WinJS.Promise.join([
						Gallery.ProjectManager.getRecentMultipleProject().then(function (proj) {
							recentProject = proj;
						})
					]).then(function () {
						return ExecutionLock.Foreground.acquire(5000);
					}).then(loadFunc = function () {
						if (recentProject == null) {
							recentProjectTitle.textContent = getStringRes("Home.Preview.Item.NoneRecentProject");
							recentProjectTileImages.style.display = "none";
							recentProjectTileUpdateTip.style.display = "none";
						} else {
							recentProjectTileImages.style.display = "";
							recentProjectTileUpdateTip.style.display = "";
							recentProjectTitle.textContent = getStringRes("Home.Preview.Item.DetailRecentProject").format(recentProject.name, new Date(parseInt(recentProject.id)).toLocaleString());
							tileTable.setSize(recentProject.column, recentProject.row);
							tileTable.setTilesSize(recentProject.tilesSize);
							tileTable.setShowOnly(true);
							tileTable.setShowScroll(false);
							recentProjectTileImages.style.minWidth = tileTable.getForeWidth() + "px";
							recentProjectDisplay.style.minWidth = (tileTable.getForeWidth() + 1) + "px";
							recentProjectTileImages.style.minHeight = tileTable.getForeHeight() + "px";
							recentProjectDisplay.querySelector(".center").classList.add("loading");
							return tpm.get(recentProject.id).then(function (item) {
								if (!item) {
									var index = 0;
									var delay = (recentProject.cycleDelay || 15) * 60 * 100 * 0.5;
									//delay = 2000;
									var nextUpdate = new Date(Date.now() + delay);
									var dispFunc = null;
									toggleTimer = setInterval(dispFunc = function () {
										/** @type {Gallery.ImageManager} */
										var imgmgr = recentProject.getImageManager();
										var imglength = void 0;
										imgmgr.length().then(function (len) {
											imglength = len;
											if (length == 0) Promise.wrapError();
											return imgmgr.at(index);
										}).then(function (item) {
											if (item) {
												tileTable.setTilesImages(item.datas);
											}
											var now = Date.now();
											var remain = nextUpdate - now;
											if (remain < 0) {
												nextUpdate = new Date(now + delay);
												remain = delay;
											}
											index = (index + 1) % imglength;
										}).then(function () {
											recentProjectTileUpdateTip.textContent = getStringRes("Home.Preview.Item.ChangePreview")
												.format(nextUpdate.toLocaleString(
													Windows.Globalization.ApplicationLanguages.languages,
													{
														hour: "2-digit",
														minute: "2-digit",
														second: "2-digit"
													}), formatDuration(delay), (index + 1));
										}, function (ex) { });
									}, delay);
									dispFunc();
								} else {
									var index = item.index || 0;
									var lastUpdateDate = item.changeDate;
									var delay = (recentProject.cycleDelay || 15) * 60 * 1000;
									var delta = (lastUpdateDate.getTime() + delay) - Date.now();
									if (delta < 0) delta = 1;
									var nextUpdate = new Date(lastUpdateDate.getTime() + delay);
									var dispFunc = null;
									(function () {
										/** @type {Gallery.ImageManager} */
										var imgmgr = recentProject.getImageManager();
										var imglen = 0;
										imgmgr.length().then(function (len) {
											imglen = len;
											if (len == 0) return;
										}).then(function () {
											return imgmgr.at(index);
										}).then(function (item) {
											if (item) {
												tileTable.setTilesImages(item.datas);
											}
											var now = Date.now();
											var remain = nextUpdate - lastUpdateDate;
											if (remain < 0) {
												nextUpdate = new Date(now + delay);
												remain = delay;
											}
											index = (index + 1) % imglen;
										}).then(function () {
											recentProjectTileUpdateTip.textContent =
											getStringRes("Home.Preview.Item.ChangeTile")
												.format(nextUpdate.toLocaleString(
													Windows.Globalization.ApplicationLanguages.languages,
													{
														hour: "2-digit",
														minute: "2-digit",
														second: "2-digit"
													}), formatDuration(parseInt(delta)), (index + 1));
										}, function (ex) { });
									})();
									timeoutTimer = setTimeout(function () {
										toggleTimer = setInterval(dispFunc = function () {
											/** @type {Gallery.ImageManager} */
											var imgmgr = recentProject.getImageManager();
											var imglen = 0;
											imgmgr.length().then(function (len) {
												imglen = len;
												if (len == 0) Promise.wrapError();
												return imgmgr.at(index);
											}).then(function (item) {
												if (item) {
													tileTable.setTilesImages(item.datas);
												}
												var now = Date.now();
												var remain = nextUpdate - now;
												if (remain < 0) {
													nextUpdate = new Date(now + delay);
													remain = delay;
												}
												index = (index + 1) % imglen;
											}).then(function () {
												recentProjectTileUpdateTip.textContent = getStringRes("Home.Preview.Item.ChangeTile")
													.format(nextUpdate.toLocaleString(
													Windows.Globalization.ApplicationLanguages.languages,
													{
														hour: "2-digit",
														minute: "2-digit",
														second: "2-digit"
													}), formatDuration(parseInt(delay)), (index + 1));
											});
										}, delay);
										dispFunc();
									}, delta);
								}
							}).then(function () {
								recentProjectDisplay.querySelector(".center").classList.remove("loading");
							}, function () {
								recentProjectDisplay.querySelector(".center").classList.remove("loading");
							}).then (function () {}, function () {});
						}
					}, function (err) {
						recentProjectTitle.textContent = getStringRes("Home.Preview.Error").format(err.message || err);
						recentProjectTileImages.style.display = "none";
						recentProjectTileUpdateTip.style.display = "none";
						recentProjectDisplay.querySelector(".center").classList.remove("loading");
						reloadTimer = setTimeout(loadFunc, 5 * 60 * 1000);
					}).done (function () {
						ExecutionLock.Foreground.release();
					}, function () {
						ExecutionLock.Foreground.release();
					});
				});
				setTimeout(function () {
					btncreatenew.onclick = function (e) {
						var self = this;
						this.disabled = true;
						var msgdlg = new Windows.UI.Popups.MessageDialog(getStringRes("Home.Guide.Item.CreateProject.Ask"));
						var single = new Windows.UI.Popups.UICommand(getStringRes("Home.Guide.Item.CreateProject.Single"), function () {
							WinJS.Navigation.navigate("/pages/singletile/singletile.html", {
								action: "new",
								type: Gallery.ProjectType.single
							});
							self.disabled = false;
						}, "single");
						var multi = new Windows.UI.Popups.UICommand(getStringRes("Home.Guide.Item.CreateProject.Multiple"), function () {
							WinJS.Navigation.navigate("/pages/tileset/tileset.html", {
								action: "new",
								type: Gallery.ProjectType.multiple
							});
							self.disabled = false;
						}, "multi");
						var cancel = new Windows.UI.Popups.UICommand(getStringRes("Home.Guide.Item.CreateProject.Cancel"), function () {
							self.disabled = false;
						}, "cancel");
						msgdlg.commands.append(single);
						msgdlg.commands.append(multi);
						msgdlg.commands.append(cancel);
						msgdlg.cancelCommandIndex = 2;
						msgdlg.showAsync();
					};
					btnmanage.onclick = function (e) {
						WinJS.Navigation.navigate("/pages/manager/manager.html");
					};
				}, 0);
			});
		},
		unload: function () {
			if (timeoutTimer) clearTimeout(timeoutTimer);
			if (toggleTimer) clearInterval(toggleTimer);
			if (counterTimer) clearInterval(counterTimer);
			if (reloadTimer) clearTimeout(reloadTimer);
			if (projectChangePromise) projectChangePromise.cancel();
			timeoutTimer = null;
			toggleTimer = null;
			counterTimer = null;
			reloadTimer = null;
		}
	});
})();
