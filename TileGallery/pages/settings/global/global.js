// 有关“页面控制”模板的简介，请参阅以下文档:
// http://go.microsoft.com/fwlink/?LinkId=232511
(function () {
    "use strict";

    WinJS.UI.Pages.define("/pages/settings/global/global.html", {
        // 每当用户导航至该页面时都要调用此函数。它
        // 使用应用程序的数据填充页面元素。
        ready: function (element, options) {
        	// TODO: 在此处初始化页面。
        	return WinJS.Resources.processAll().then(null, Promise.wrap).then(function () {
        		var localSettings = Windows.Storage.ApplicationData.current.localSettings;
        		var itemPreviewImageE = document.getElementById("global-previewimage");
        		var itemCenterDispE = document.getElementById("global-centerdisp");
        		var itemSwitchBottomE = document.getElementById("global-switchbottom");
        		var itemPI = itemPreviewImageE.winControl;
        		var itemCD = itemCenterDispE.winControl;
        		var itemSwB = itemSwitchBottomE.winControl;
        		itemPI.checked = localSettings.values["previewImage"] || false;
        		itemCD.checked = localSettings.values["centerDisplay"] || false;
        		itemSwB.checked = localSettings.values["enableTileTranslateFromBottom"] || false;
        		itemPI.onchange = function () {
        			localSettings.values["previewImage"] = itemPI.checked;
        		};
        		itemCD.onchange = function () {
        			localSettings.values["centerDisplay"] = itemCD.checked;
        		};
        		itemSwB.onchange = function () {
        			localSettings.values["enableTileTranslateFromBottom"] = itemSwB.checked;
        		}
        	});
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
