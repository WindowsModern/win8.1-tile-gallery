// 有关“页面控制”模板的简介，请参阅以下文档:
// http://go.microsoft.com/fwlink/?LinkId=232511
(function () {
    "use strict";

    WinJS.UI.Pages.define("/pages/winjsctrls/winjsctrls.html", {
        // 每当用户导航至该页面时都要调用此函数。它
        // 使用应用程序的数据填充页面元素。
    	ready: function (element, options) {

    		WinJS.UI.processAll();

    		// 数据
    		var data = new WinJS.Binding.List([
				{ title: "项目 1" },
				{ title: "项目 2" },
				{ title: "项目 3" }
    		]);

    		// 使用 HTML 中的 Binding.Template
    		var template = document.getElementById("itemTemplate");

    		// ListView
    		var listView = document.getElementById("listView").winControl;
    		listView.itemDataSource = data.dataSource;
    		listView.layout = new WinJS.UI.GridLayout();
    		listView.itemTemplate = template;

    		// FlipView
    		var flipView = document.getElementById("flipView").winControl;
    		flipView.itemDataSource = data.dataSource;
    		flipView.itemTemplate = template;

    		// Repeater
    		var repeater = document.getElementById("repeater").winControl;
    		repeater.data = data;
    		repeater.template = template;

    		// Flyout
    		document.getElementById("flyBtn").onclick = function () {
    			document.getElementById("myFlyout").winControl.show(this);
    		};

    		// Menu
    		document.getElementById("menuBtn").onclick = function () {
    			document.getElementById("myMenu").winControl.show(this);
    		};

    		// ContentDialog
    		document.getElementById("dialogBtn").onclick = function () {
    			document.getElementById("contentDialog").winControl.showAsync();
    		};

    		var tooltip = new WinJS.UI.Tooltip(
				document.getElementById("tooltipBtn"),
				{
    				innerHTML: "这是提示信息"
				}
			);
    		// Tooltip
    		new WinJS.UI.Tooltip(
				document.getElementById("tooltipBtn"),
				{
					innerHTML: "这是提示信息"
				}
			);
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
