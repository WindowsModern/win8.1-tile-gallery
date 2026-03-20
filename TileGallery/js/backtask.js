/// <reference path="//Microsoft.WinJS.2.0/js/base.js" />
/// <reference path="/js/data.js" />
/// <reference path="/js/promise.js" />
/// <reference path="/js/project.js" />
/// <reference path="/js/livetile.js" />
/// <reference path="/js/occupy.js" />
(function (global) {
	"use strict";
	importScripts(
		"//Microsoft.WinJS.2.0/js/base.js",
		"/js/data.js",
		"/js/promise.js",
		"/js/project.js",
		"/js/livetile.js",
		"/js/occupy.js"
	);
	var wrt = Windows;
	var btinst = wrt.UI.WebUI.WebUIBackgroundTaskInstance.current;
	var g = Gallery;
	var tpmgr = g.TilePollManager;
	var pm = g.ProjectManager;
	var pt = g.ProjectType;
	var ts = g.TileSize;
	var ss = wrt.UI.StartScreen;
	var Uri = wrt.Foundation.Uri;
	/** @type {Promise<Object<string, TileChangeRecord>>} */
	var tileChangeRecord = {};
	/**
	 * 异步串行遍历数组
	 *
	 * @param {Array} arr - 待遍历数组
	 * @param {function} callback - 异步回调函数，原型 function(item, index, operations) 返回 Promise
	 * @param {boolean} [breakWhenThrow] - 当 callback Promise reject 时是否中止遍历，默认为假
	 * @param {function} [onProgress] - 可选回调：function(progress) progress = {curr, total, completed, error}
	 *
	 * @returns {Promise<{curr:number, total:number, completed:number, error:any}>}
	 */
	function forEachAsync(arr, callback, breakWhenThrow, onProgress) {
		if (typeof breakWhenThrow === "undefined" || breakWhenThrow === null) breakWhenThrow = false;
		return new Promise(function (resolve, reject) {
			var total = arr.length;
			var curr = 0;
			var completed = 0;
			var error = null;
			var shouldBreak = false;
			function operationsFactory() {
				return {
					break: function () { shouldBreak = true; },
					continue: function () { /* 空函数，可选 */ }
				};
			}
			function next() {
				if (curr >= total || shouldBreak) {
					return resolve({
						curr: curr,
						total: total,
						completed: completed,
						error: error
					});
				}
				var item = arr[curr];
				var index = curr;
				curr++;
				var operations = operationsFactory();
				try {
					var result = callback(item, index, operations);
					if (!result || typeof result.then !== "function") {
						// callback 不是 Promise，则直接当作 resolved
						completed++;
						if (onProgress) onProgress({ curr: curr, total: total, completed: completed, error: error });
						if (shouldBreak) return resolve({ curr: curr, total: total, completed: completed, error: error });
						return next();
					}
					result.then(function (res) {
						completed++;
						if (onProgress) onProgress({ curr: curr, total: total, completed: completed, error: error });

						if (shouldBreak)
							return resolve({ curr: curr, total: total, completed: completed, error: error });

						next();
					}, function (err) {
						error = err;

						if (breakWhenThrow) {
							return reject(err);
						} else {
							completed++;
							if (onProgress)
								onProgress({ curr: curr, total: total, completed: completed, error: error });

							if (shouldBreak)
								return resolve({ curr: curr, total: total, completed: completed, error: error });

							next();
						}
					}
);
				} catch (ex) {
					error = ex;
					if (breakWhenThrow) {
						return reject(ex);
					} else {
						completed++;
						if (onProgress)
							onProgress({ curr: curr, total: total, completed: completed, error: error });
						if (shouldBreak)
							return resolve({ curr: curr, total: total, completed: completed, error: error });
						next();
					}
				}
			}
			next();
		});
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
	ExecutionLock.Background.acquire(300000).then(function () {
		return tpmgr.read();
	}).then(function (dict) {
		tileChangeRecord = dict || {};
		return pm.getProjectList();
	}).then(function (list) {
		list = list || [];
		return forEachAsync(list, function (item, index, operations) {
			/** @type {Gallery.ImageManager} */
			var imgmgr = null;
			/** @type {Gallery.TileManager} */
			var tilemgr = null;
			/** @type {Gallery.Project} */
			var project = null;
			return g.Project.open(item).then(function (proj) {
				/// <param name="proj" type="Gallery.Project" /> 
				project = proj;
				if (project.isProcessing()) return Promise.as();
				/// <var name="imgmgr" type="Gallery.ImageManager" />
				imgmgr = proj.getImageManager();
				/// <var name="tilemgr" type="Gallery.TileManager" />
				tilemgr = proj.getTileManager();
				var lastIndex = void 0;
				var imgLength = 0;
				/** @type {Date} */
				var lastUpdateTime = void 0;
				if (tileChangeRecord) {
					var rec = tileChangeRecord[proj.id];
					try {
						if (typeof rec.index !== "undefined") lastIndex = parseInt(rec.index);
						if (typeof rec.index !== "undefined") lastUpdateTime = rec.changeDate;
					} catch (e) {}
				}
				if (lastUpdateTime) {
					if (minutesDiff(new Date(), lastUpdateTime) + 1 < parseInt(proj.cycleDelay)) return Promise.as();
				}
				var nextIndex = void 0;
				return imgmgr.length().then(function (len) {
					imgLength = len;
					if (typeof lastIndex === "undefined") nextIndex = 0;
					else nextIndex = (lastIndex + 1) % len;
					return tilemgr.open().then(function () {
						return tpmgr.set(proj.id, nextIndex)
					});
				}).then(function () {
					return imgmgr.at(nextIndex);
				}).then(function (item) {
					/** @type {Array<Array<Gallery.TileSize, { name: string, url: string }>>} */
					var datas = item.datas;
					/** @type {Array<Windows.UI.StartScreen.SecondaryTile>} */
					var tilelist = [];
					switch (proj.type) {
						case pt.multiple: {
							/** @type {Gallery.Project.MultipleProject} */
							proj;
							for (var i = 0; i < proj.row; i++) {
								for (var j = 0; j < proj.column; j++) {
									var imgData = datas[i][j];
									if (!imgData) continue;
									var tileId = tilemgr.datas[i][j];
									if (!tileId) continue;
									if (!ss.SecondaryTile.exists(tileId)) continue;
									var tile = new ss.SecondaryTile(tileId);
									var tve = tile.visualElements;
									var szs = Object.keys(imgData);
									szs.forEach(function (item, index) {
										var sz = item;
										var url = imgData[item].url;
										switch (sz) {
											case ts.medium:
												tve.square70x70Logo =
													tve.square150x150Logo =
													new Uri(url);
												break;
											case ts.wide:
												tve.wide310x150Logo = new Uri(url); break;
											case ts.large:
												tve.square310x310Logo = new Uri(url); break;

										}
									});
									tilelist.push(tile);
								}
							}
							return forEachAsync(tilelist, function (item) {
								/// <param name="item" type="Windows.UI.StartScreen.SecondaryTile" />
								if (!item) return Promise.as();
								return item.updateAsync().then(function () {
									//return Promise.delay(200);
									//console.log(item.tileId, "update succeeded!");
								}, function (ex) {
									//debugger;
									//console.error(item.tileId, "Error", ex);
									return Promise.wrap();
								});
							}, false);
						} break;
						case pt.single: {
							nextIndex = (nextIndex + 4) % imgLength;
							return tpmgr.set(proj.id, nextIndex).then(function () {
								/// <param name="proj" type="Gallery.Project.SingleProject" />
								proj;
								/// <var name="tileId" type="string" />
								var tileId = tilemgr.datas;
								if (!ss.SecondaryTile.exists(tileId)) return Promise.as();
								return imgmgr.getRange(nextIndex, 5, true).then(function (arr) {
									/// <param name="arr" type="Array" />
									if (!arr || !arr.length) return;
									/// <var name="firstImg" type="Gallery.ImageItemSingle" />
									var firstImg = arr[0];
									var st = new ss.SecondaryTile(tileId);
									var ve = st.visualElements;
									ve.square70x70Logo =
										ve.square150x150Logo =
										new Uri(firstImg.tiles.medium.url);
									ve.wide310x150Logo = new Uri(firstImg.tiles.wide.url);
									ve.square310x310Logo = new Uri(firstImg.tiles.large.url);
									var ltmgr = wrt.UI.Notifications.TileUpdateManager.createTileUpdaterForSecondaryTile(tileId);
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
									//ltmgr.clear();
									tilebindings.forEach(function (tb) {
										/// <param name="tb" type="LiveTile.TileBinding" />
										ltmgr.update(new wrt.UI.Notifications.TileNotification(tb.getXml()));
									});
									return st.updateAsync().then(null, Promise.wrap);
								});
							});
						} break;
					}
					return Promise.as();
				});
			}, function (err) {
				err;
			})
		}, false).then(function () {
			tpmgr.cleanFromProjectList(list);
		});
	}).then(function (c) {
		btinst.succeeded = true;
		return ExecutionLock.Background.release();
	}, function (e) {
		btinst.succeeded = false;
		return ExecutionLock.Background.release();
	}).done(function () {
		close();
	}, function () {
		close();
	})
})(this);