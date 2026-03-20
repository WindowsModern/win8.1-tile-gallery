(function (global) {
	"use strict";
	global.DetailPageRegister = {
		register: function (pageClass) {
			global.detailPage = pageClass;
		},
		hide: function () {
			parent.closeDetailPage();
		}
	};
})(this);