(function (global) {
	"use strict";
	global.DetailPageRegister = {
		register: function (pageClass) {
			global.detailPage = pageClass;
		},
		hide: function () {
			try {
				parent.closeDetailPage();
			} catch (e) { }
		}
	};
})(this);