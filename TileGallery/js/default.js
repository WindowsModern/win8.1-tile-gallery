// 有关“导航”模板的简介，请参阅以下文档:
// http://go.microsoft.com/fwlink/?LinkId=232506
(function () {
    "use strict";

    var activation = Windows.ApplicationModel.Activation;
    var app = WinJS.Application;
    var nav = WinJS.Navigation;
    var sched = WinJS.Utilities.Scheduler;
    var ui = WinJS.UI;
    var argsLoadTimer = null;
    function parseArgs(str) {
    	var obj = {};
    	str.split("&").forEach(function (p) {
    		var kv = p.split("=");
    		obj[kv[0]] = kv[1];
    	});
    	return obj;
    }
    app.addEventListener("activated", function (args) {
        if (args.detail.kind === activation.ActivationKind.launch) {
            if (args.detail.previousExecutionState !== activation.ApplicationExecutionState.terminated) {
                // TODO: 此应用程序刚刚启动。在此处初始化
            	//您的应用程序。
            	var background = Windows.ApplicationModel.Background;
            	var backTask = {
            		name: "TileGallery.TileUpdater",
            		entry: "js\\backtask.js"
            	};
            	var iter = background.BackgroundTaskRegistration.allTasks.first();
            	var hasTask = false;
            	while (iter.hasCurrent) {
            		var task = iter.current.value;
            		if (task.name === backTask.name) {
            			hasTask = true;
            			break;
            		}
            		iter.moveNext();
            	}
            	if (!hasTask) {
            		background.BackgroundExecutionManager.requestAccessAsync().then(function () {
            			var trigger = new background.TimeTrigger(15, false);
            			var builder = new background.BackgroundTaskBuilder();
            			builder.name = backTask.name;
            			builder.taskEntryPoint = backTask.entry;
            			builder.setTrigger(trigger);
            			var task = builder.register();
            		});
            	} 
            } else {
                // TODO: 此应用程序已挂起，然后终止。
                // 若要创造顺畅的用户体验，请在此处还原应用程序状态，使应用似乎永不停止运行。
            }

            nav.history = app.sessionState.history || {};
            nav.history.current.initialPlaceholder = true;

            //优化应用程序的加载过程，并在显示初始屏幕时执行高优先级的计划作业。
            ui.disableAnimations();
            var p = ui.processAll().then(function () {
            	if (args.detail.arguments && (args.detail.arguments || "").trim().length > 0) {
            		if (argsLoadTimer) clearTimeout(argsLoadTimer);
            		argsLoadTimer = setTimeout(function () {
            			nav.navigate("/pages/manager/manager.html", { id: parseArgs(args.detail.arguments)["id"] });
            			argsLoadTimer = null;
            		}, 1000);
            	}
            	return nav.navigate(nav.location || Application.navigator.home, nav.state);
            }).then(function () {
            	return sched.requestDrain(sched.Priority.aboveNormal + 1);
            }).then(function () {
            	ui.enableAnimations();
            }).then(function () {
            });

            args.setPromise(p);
        }
    });
    app.onsettings = function (e) {
    	e.detail.applicationcommands = {
    		"global": {
    			title: WinJS.Resources.getString("Settings.Global.Title").value,
    			href: "/pages/settings/global/global.html"
    		},
    		"about": {
    			title: WinJS.Resources.getString("Settings.About.Title").value,
    			href: "/pages/settings/about/about.html"
    		}
    	};
    	WinJS.UI.SettingsFlyout.populateSettings(e);
    };
    app.oncheckpoint = function (args) {
        // TODO: 即将挂起此应用程序。在此处保存
        //需要在挂起中保留的任何状态。如果您需要
        //在应用程序挂起之前完成异步操作
        //，请调用 args.setPromise()。
    	app.sessionState.history = nav.history;
    	if (argsLoadTimer) clearTimeout(argsLoadTimer);
    	argsLoadTimer = null;
    };

    app.start();
})();
