// 有关“页面控制”模板的简介，请参阅以下文档:
// http://go.microsoft.com/fwlink/?LinkId=232511
/// <reference path="//Microsoft.WinJS.2.0/js/base.js" />
/// <reference path="//Microsoft.WinJS.2.0/js/ui.js" />
/// <reference path="/pages/tiletable/tiletable.js" />
/// <reference path="/js/project.js" />
/// <reference path="/js/data.js" />
/// <reference path="/js/handler.js" />
/// <reference path="/js/promise.js" />
/// <reference path="/js/color.js" />
/// <reference path="/js/occupy.js" />
(function (global) {
	"use strict";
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
		if (timer) clearTimeout(timer);
		var loadingform = document.getElementById("tileset-loadingframe");
		loadingform.style.opacity = 0;
		timer = setTimeout(function () {
			loadingform.style.display = "none";
			timer = null;
		}, 500);
	}
	function setLoadingText(text) {
		var loadingform = document.getElementById("tileset-loadingframe");
		loadingform.querySelector(".text").textContent = text;
	}
	var timer2 = null;
	function showTip(text, status) {
		var tipnode = document.getElementById("tileset-tip");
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
		}, 5000);
	}
	function hideTip() {
		var tipnode = document.getElementById("tileset-tip");
		if (timer2) clearTimeout(timer2);
		tipnode.classList.remove("show");
	}
	function hideLoadingAndShowError(error, timeout) {
		hideLoading();
		showTip(error.message || error, "error", timeout || 5000);
	}
	global.ManagerParent = {
		Loading: {
			show: showLoading,
			setText: setLoadingText,
			hide: hideLoading
		},
		Tip: {
			show: showTip,
			hide: hideTip
		},
		hideLoadingAndShowError: hideLoadingAndShowError,
		ContentDialog: {
			Dialog: WinJS.UI.ContentDialog,
			Command: WinJS.UI.ContentDialogCommand
		},
		Navigation: WinJS.Navigation
	};
	global.ManagerTip = ManagerParent;
})(this);
(function (global) {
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
	const icon = {
		multi: "",
		single: ""
	};
	var hideTimeout = null;
	var lastPath = null;
	var lastOptions = null;
	function showDetailPage(path, showWidth, options) {
		if (hideTimeout) clearTimeout(hideTimeout);
		hideTimeout = null;
		var shell = document.getElementById("manager-detailpage");
		shell.classList.remove("narrow");
		shell.classList.remove("wide");
		shell.classList.add(showWidth || "narrow")
		shell.onload = function () {
			var win = shell.contentWindow;
			var onRegister = function () {
				win.detailPage.detailReady(options);
			};
			var isRegister = function () {
				return typeof win.detailPage !== "undefined";
			};
			var checkRegister = function () {
				if (isRegister()) {
					var sf = win.document.querySelector(".win-settingsflyout");
					sf.style.display = "";
					sf.style.opacity = "";
					sf.style.visibility = "";
					sf.classList.remove("win-wide");
					sf.classList.remove("win-narrow");
					sf.classList.add("win-" + (showWidth || "narrow"));
					onRegister();
				}
				else setTimeout(checkRegister, 200);
			}
			checkRegister();
			shell.classList.add("show");
		};
		shell.onerror = hideDetailPage;
		shell.onbeforeunload = hideDetailPage;
		if (shell.getAttribute("src") != path || JSON.stringify(lastOptions) != JSON.stringify(options))
			shell.src = path;
		else {
			shell.classList.add("show");
			setTimeout(function () {
				try {
					var sf = shell.contentWindow.document.querySelector(".win-settingsflyout");
					sf.style.display = "";
					sf.style.opacity = "";
					sf.style.visibility = "";
					sf.classList.remove("win-wide");
					sf.classList.remove("win-narrow");
					sf.classList.add("win-" + (showWidth || "narrow"));
				} catch (e) { }
			}, 500);
		}
		lastPath = path;
		lastOptions = options;
	}
	function hideDetailPage() {
		if (hideTimeout) clearTimeout(hideTimeout);
		hideTimeout = null;
		var shell = document.getElementById("manager-detailpage");
		shell.classList.remove("show");
	}
	global.closeDetailPage = hideDetailPage;
	var isLoading = false;
	var loadingTimer = null;
	WinJS.UI.Pages.define("/pages/manager/manager.html", {
		// 每当用户导航至该页面时都要调用此函数。它
		// 使用应用程序的数据填充页面元素。
		ready: function (element, options) {
			// TODO: 在此处初始化页面。
			var projContainer = document.getElementById("container-projectmgr");
			var procProjContainer = document.getElementById("container-processingprojectmgr");
			var tempProjContainer = document.getElementById("container-tempprojectmgr");
			var projListViewE = projContainer.querySelector("#project-list");
			var procProjListViewE = procProjContainer.querySelector("#project-list");
			var tempProjListViewE = tempProjContainer.querySelector("#project-list");
			WinJS.Resources.processAll().then(function () {
				return ExecutionLock.Foreground.acquire(5000).then(function () {
					return Promise.timeout(isLoading ? 500 : 0)
				});
			}).then(function () {
				isLoading = true;
				loadingTimer = setTimeout(function () {
					isLoading = false;
					loadingTimer = null;
				}, 300);
				projContainer.winControl.header = sres("Manager.Project.Title");
				tempProjContainer.winControl.header = sres("Manager.TempProject.Title");
				procProjContainer.winControl.header = sres("Manager.ProcessingProject.Title");
				var listView = {
					proj: projListViewE.winControl,
					procproj: procProjListViewE.winControl,
					tempproj: tempProjListViewE.winControl,
					forEach: function (callback, thisArg) {
						var keys = Object.keys(this);
						keys.forEach(function (value, index, traversendObject) {
							if (callback) callback(this[value], value, traversendObject);
						}.bind(this), thisArg)
					}
				};
				var dataSrc = {
					proj: new WinJS.Binding.List(),
					procproj: new WinJS.Binding.List(),
					tempproj: new WinJS.Binding.List(),
					forEach: function (callback, thisArg) {
						var keys = Object.keys(this);
						keys.forEach(function (value, index, traversendObject) {
							if (callback)
								setTimeout(callback, 0, this[value], value, traversendObject)
							//callback(this[value], value, traversendObject);
						}.bind(this), thisArg);
					}
				}
				listView.forEach(function (winctrl, index) {
					if (index == "forEach") return;
					/** @type {WinJS.UI.ListView} */
					var listctrl = winctrl;
					/** @type {WinJS.Binding.List} */
					var datasrc = dataSrc[index];
					//winctrl.tapBehavior = "directSelect";
					//winctrl.layout = new WinJS.UI.ListLayout();
					winctrl.itemDataSource = dataSrc[index].dataSource;
					winctrl.itemTemplate = function (item) {
						var template = document.getElementById("project-itemtemplate");
						var retel = template.winControl.renderItem(item);
						var ele = retel.element._value;
						return item.then(function (item) {
							/** @type {string|number} */
							var data_id = item.data;
							/** @type {HTMLSpanElement} */
							var name = ele.querySelector(".name");
							/** @type {HTMLSpanElement} */
							var id = ele.querySelector(".id");
							/** @type {HTMLSpanElement} */
							var desc = ele.querySelector(".description");
							/** @type {HTMLDivElement} */
							var imgcont = ele.querySelector(".projimg");
							/** @type {HTMLSpanElement} */
							var eicon = ele.querySelector(".icon");
							switch (index) {
								case "proj":
									return g.Project.open(data_id).then(function (proj) {
										/** @type {Gallery.Project} */
										proj;
										name.title = name.textContent = proj.name;
										id.textContent = new Date(parseInt(proj.id)).toLocaleString();
										id.title = proj.id;
										desc.title = desc.textContent = proj.description;
										if ((proj.name || "").trim().length <= 0) {
											name.textContent = id.textContent;
											id.textContent = "";
										}
										ele.querySelector(".project-list-item").classList.add("showicon");
										switch (proj.type) {
											case g.ProjectType.multiple: eicon.textContent = icon.multi; break;
											case g.ProjectType.single: eicon.textContent = icon.single; break;
										}
										try {
											var backcolor = Color.parse(proj.backgroundColor);
											imgcont.style.backgroundColor = proj.backgroundColor;
											if (backcolor.luminance > 0.82) {
												eicon.style.color = "black";
											} else {
												eicon.style.color = "white";
											}
										} catch (e) { }
										return retel;
									});
									break;
								case "procproj":
									var procproj = g.ProcessingProject.open(data_id);
									return procproj.readData().then(function (datas) {
										name.textContent = new Date(parseInt(data_id)).toLocaleString();
										name.title = data_id;
										id.textContent = sres("Manager.ProcessingProject.AffectProject").format(datas.id);
										id.title = new Date(parseInt(datas.id)).toLocaleString();
										desc.textContent = sres("Manager.ProcessingProject.Description").format((function (action) {
											switch (action) {
												case "new": return sres("Manager.Project.Action.Create");
												case "edit": return sres("Manager.Project.Action.Edit");
											}
										})(datas.action), (function (type) {
											switch (type) {
												case g.ProjectType.multiple: return sres("Manager.Project.Type.Multiple");
												case g.ProjectType.single: return sres("Manager.Project.Type.Single");
											}
										})(datas.type));
										ele.querySelector(".project-list-item").classList.add("showicon");
										switch (datas.type) {
											case g.ProjectType.multiple: eicon.textContent = icon.multi; break;
											case g.ProjectType.single: eicon.textContent = icon.single; break;
										}
										try {
											var backcolor = Color.parse(datas.backgroundColor || "transparent");
											imgcont.style.backgroundColor = datas.backgroundColor;
											if (backcolor.luminance > 0.82) {
												eicon.style.color = "black";
											} else {
												eicon.style.color = "white";
											}
										} catch (e) {
											imgcont.style.backgroundColor = "transparent";
										}
										return retel;
									});
									break;
								case "tempproj":
									return g.TempProjectManager.open(data_id).then(function (tempproj) {
										/** @type {Gallery.TempProject} */
										tempproj;
										name.textContent = new Date(parseInt(tempproj.id)).toLocaleString();
										name.title = tempproj.id;
										switch (tempproj.datas.previousAction) {
											case "new":
												id.textContent = sres("Manager.Project.Action.Create"); break;
											case "edit":
												id.textContent = sres("Manager.TempProject.Action.Edit").format(tempproj.datas.projectId); break;
										}
										switch (tempproj.datas.type) {
											case g.ProjectType.single:
												desc.textContent = sres("Manager.Project.Type.Single"); break;
											case g.ProjectType.multiple:
												desc.textContent = sres("Manager.Project.Type.Multiple"); break;
										}
										ele.querySelector(".project-list-item").classList.add("showicon");
										switch (tempproj.datas.type) {
											case g.ProjectType.multiple: eicon.textContent = icon.multi; break;
											case g.ProjectType.single: eicon.textContent = icon.single; break;
										}
										try {
											var backcolor = Color.parse(tempproj.datas.tileBackground || "transparent");
											imgcont.style.backgroundColor = tempproj.datas.tileBackground;
											if (backcolor.luminance > 0.82) {
												eicon.style.color = "black";
											} else {
												eicon.style.color = "white";
											}
										} catch (e) {
											imgcont.style.backgroundColor = "transparent";
										}
										return retel;
									});
									break;
							}
							return Promise.as(retel);
						});
					};
					winctrl.addEventListener("loadingstatechanged", function (e) {
						switch (listView.loadingState) {
							case "itemsLoading":
								ManagerTip.Loading.show(sres("Manager.Loading.PleaseWait"));
								break;
							case "complete":
								ManagerTip.Loading.hide();
								break;
						}
					});
					switch (index) {
						case "proj":
							winctrl.addEventListener("iteminvoked", function (e) {
								e.detail.itemPromise.then(function (item) {
									showDetailPage("/pages/detail/project/forproject.html", "wide", { id: item.data });
								});
							});
							break;
						case "procproj":
							winctrl.addEventListener("iteminvoked", function (e) {
								e.detail.itemPromise.then(function (item) {
									showDetailPage("/pages/detail/procproj/forprocproj.html", "wide", { id: item.data });
								});
							});
							break;
						case "tempproj":
							winctrl.addEventListener("iteminvoked", function (e) {
								e.detail.itemPromise.then(function (item) {
									showDetailPage("/pages/detail/tempproject/fortempproject.html", "wide", { id: item.data });
								});
							});
							break;
					}
				});
				global.ManagerParent.Projects = {
					load: function () {
						listView.forEach(function (winctrl, index) {
							if (index == "forEach") return;
							/** @type {WinJS.UI.ListView} */
							var listctrl = winctrl;
							/** @type {WinJS.Binding.List} */
							var datasrc = dataSrc[index];
							datasrc.splice(0, datasrc.length);
							switch (index) {
								case "proj":
									return g.ProjectManager.list().then(function (list) {
										(list || []).forEach(function (projid) {
											datasrc.push(projid);
										});
										if (options) {
											var loadid = datasrc.indexOf(options.id);
											if (loadid >= 0) {
												winctrl.selection.set(loadid);
												showDetailPage("/pages/detail/project/forproject.html", "wide", { id: options.id });
											}
											delete options.id;
										}
									});
									break;
								case "procproj":
									return g.ProcessingProjectManager.getProjectList().then(function (list) {
										(list || []).forEach(function (projid) {
											datasrc.push(projid);
										});
									});
									break;
								case "tempproj":
									return g.TempProjectManager.list().then(function (list) {
										(list || []).forEach(function (projid) {
											datasrc.push(projid);
										});
									});
									break;
							}
						});
					}
				};
				return global.ManagerParent.Projects.load();
			}).then(function () {
				ExecutionLock.Foreground.release();
			}, function () {
				ExecutionLock.Foreground.release();
			});
		},

		unload: function () {
			// TODO: 响应导航到其他页。
			if (loadingTimer) clearTimeout(loadingTimer);
			loadingTimer = null;
			isLoading = false;
		},

		updateLayout: function (element) {
			/// <param name="element" domElement="true" />

			// TODO: 响应布局的更改。
		}
	});
})(this);
