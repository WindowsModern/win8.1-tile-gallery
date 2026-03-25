// 有关“页面控制”模板的简介，请参阅以下文档:
// http://go.microsoft.com/fwlink/?LinkId=232511
(function () {
    "use strict";
    var pkg = Windows.ApplicationModel.Package.current;
    function formatVersion(ver) {
    	return ver.major + "." + ver.minor + "." + ver.build + "." + ver.revision;
    }
    function sres(resId) {
    	return WinJS.Resources.getString(resId).value;
    }
    WinJS.UI.Pages.define("/pages/settings/about/about.html", {
        // 每当用户导航至该页面时都要调用此函数。它
        // 使用应用程序的数据填充页面元素。
        ready: function (element, options) {
        	// TODO: 在此处初始化页面。
        	return WinJS.Resources.processAll().then(null, Promise.wrap).then(function () {
        		var dispCurrVer = document.getElementById("ab-ver");
        		var dispPublisher = document.getElementById("ab-pub");
        		var dispCheckUpdate = document.getElementById("ab-chk");
        		var dispChkUpdateResult = document.getElementById("ab-chkr");
        		dispPublisher.textContent = pkg.publisherDisplayName;
        		dispCurrVer.textContent = sres("Settings.Item.Version").replace("{0}", formatVersion(pkg.id.version));
        		dispCheckUpdate.onclick = function () {
        			var self = this;
        			self.disabled = true;
        			dispChkUpdateResult.innerHTML = toStaticHTML("");
        			dispChkUpdateResult.appendChild(document.createElement("progress"));
        			WinJS.xhr({
        				url: "https://api.github.com/repos/modernw/TileGallery/releases/latest"
        			}).then(function (resp) {
        				try {
        					dispChkUpdateResult.innerHTML = toStaticHTML("");
        					var json = JSON.parse(resp.responseText);
        					dispChkUpdateResult.innerHTML =
								toStaticHTML(sres("Settings.Item.CheckUpdate.ResultSuccess")
								.replace("{0}", json.tag_name)
								.replace("{1}", new Date (json.published_at).toLocaleString ())
								.replace("{2}", json.html_url)
								);
        				} catch (e) {
        					dispChkUpdateResult.textContent = sres("Settings.Item.CheckUpdate.ResultError")
							.replace("{0}", resp.status)
							.replace("{1}", resp.responseText);
        				}
        			}, function (err) {
        				dispChkUpdateResult.innerHTML = toStaticHTML("");
        				dispChkUpdateResult.textContent = err.message;
        			}).done(function () {
        				self.disabled = false;
        			}, function () {
        				self.disabled = false;
        			});
        		};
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
