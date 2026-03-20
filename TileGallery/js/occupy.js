/// <reference path="//Microsoft.WinJS.2.0/js/base.js" />
(function (global) {
	"use strict";

	var wrt = Windows;
	var storage = wrt.Storage;
	var localFolder = storage.ApplicationData.current.localFolder;

	var LOCK_FOLDER = "ExecLock";

	var FG = "foreground.lock";
	var BG = "background.lock";

	var MAX_WAIT = 5 * 60 * 1000;

	function openLockFolder() {
		return localFolder.createFolderAsync(
			LOCK_FOLDER,
			storage.CreationCollisionOption.openIfExists
		);
	}

	function getFile(name) {
		return openLockFolder().then(function (folder) {
			return folder.createFileAsync(
				name,
				storage.CreationCollisionOption.openIfExists
			);
		});
	}

	function readLock(name) {
		return getFile(name)
		.then(function (file) {
			return Windows.Storage.FileIO.readTextAsync(file);
		})
		.then(function (txt) {

			if (!txt) return null;

			try {
				return JSON.parse(txt);
			} catch (e) {
				return null;
			}

		});
	}

	function writeLock(name, expire) {

		return getFile(name).then(function (file) {

			return Windows.Storage.FileIO.writeTextAsync(
				file,
				JSON.stringify({ expire: expire })
			);

		});

	}

	function clearLock(name) {

		return getFile(name)
		.then(function (file) {

			return file.deleteAsync()
			.then(null, function () { });

		});

	}

	function isExpired(lock) {

		if (!lock) return true;

		return Date.now() > lock.expire;

	}

	function random(min, max) {

		return min + Math.random() * (max - min);

	}

	function wait(ms) {

		return WinJS.Promise.timeout(ms);

	}

	function check(name) {

		return readLock(name).then(function (lock) {

			if (!lock) return false;

			if (isExpired(lock)) {
				return clearLock(name).then(function () {
					return false;
				});
			}

			return true;

		});

	}

	function renew(name, timeout) {

		return writeLock(name, Date.now() + timeout);

	}

	/**
	 * @namespace ExecutionLock
	 * 提供前台和后台锁操作。
	 * @property {Object} Foreground - 前台锁相关方法的集合。
	 * @property {Object} Background - 后台锁相关方法的集合。
	 */
	var ExecutionLock = {};
	/**
	 * 获取前台锁。
	 * @param {number} [timeout=60000] - 锁超时时间（毫秒）。
	 * @returns {WinJS.Promise<void>} 返回 Promise，成功表示已获取锁。
	 */
	ExecutionLock.acquireForeground = function (timeout) {
		/// <signature helpKeyword="ExecutionLock.acquireForeground">
		/// <summary>获取前台锁。</summary>
		/// <param name="timeout" type="Number" optional="true">锁超时时间（毫秒），默认 60000。</param>
		/// <returns type="WinJS.Promise" locid="ExecutionLock.acquireForeground_returnValue">
		/// 返回 Promise，成功后表示已获取锁。
		/// </returns>
		/// </signature>
		if (!timeout) timeout = 60000;

		function attempt() {

			return check(BG).then(function (bg) {

				if (!bg) {

					return renew(FG, timeout);

				}

				return wait(2000).then(attempt);

			});

		}

		return attempt();

	};
	/**
	 * 释放前台锁。
	 * @returns {WinJS.Promise<void>} 返回 Promise。
	 */
	ExecutionLock.releaseForeground = function () {
		/// <signature helpKeyword="ExecutionLock.releaseForeground">
		/// <summary>释放前台锁。</summary>
		/// <returns type="WinJS.Promise" locid="ExecutionLock.releaseForeground_returnValue">
		/// 返回 Promise。
		/// </returns>
		/// </signature>
		return clearLock(FG);

	};
	/**
	 * 获取后台锁。
	 * @param {number} [timeout=60000] - 锁超时时间（毫秒）。
	 * @returns {WinJS.Promise<void>} 返回 Promise，成功表示已获取锁。
	 */
	ExecutionLock.acquireBackground = function (timeout) {
		/// <signature helpKeyword="ExecutionLock.acquireBackground">
		/// <summary>获取后台锁。</summary>
		/// <param name="timeout" type="Number" optional="true">锁超时时间（毫秒），默认 60000。</param>
		/// <returns type="WinJS.Promise" locid="ExecutionLock.acquireBackground_returnValue">
		/// 返回 Promise，成功后表示已获取锁。
		/// </returns>
		/// </signature>
		if (!timeout) timeout = 60000;

		var start = Date.now();

		function elapsed() {

			return Date.now() - start;

		}

		function remain() {

			return MAX_WAIT - elapsed();

		}

		function shortWait(i) {

			if (i >= 3) return midWait(0);

			var r = random(3000, timeout);

			return wait(r).then(loop);

		}

		function midWait(i) {

			if (i >= 3) return longWait();

			var r = random(10000, 30000);

			return wait(r).then(loop);

		}

		function longWait() {

			var r = remain();

			if (r <= 0)
				return WinJS.Promise.wrapError(
					new Error("Background lock timeout")
				);

			return wait(r).then(loop);

		}

		function loop() {

			if (elapsed() > MAX_WAIT) {

				return WinJS.Promise.wrapError(
					new Error("Background lock timeout")
				);

			}

			return check(FG).then(function (fg) {

				if (!fg) {

					return renew(BG, timeout);

				}

				return shortWait(0);

			});

		}

		return loop();

	};
	/**
	 * 释放后台锁。
	 * @returns {WinJS.Promise<void>} 返回 Promise。
	 */
	ExecutionLock.releaseBackground = function () {
		/// <signature helpKeyword="ExecutionLock.releaseBackground">
		/// <summary>释放后台锁。</summary>
		/// <returns type="WinJS.Promise" locid="ExecutionLock.releaseBackground_returnValue">
		/// 返回 Promise。
		/// </returns>
		/// </signature>
		return clearLock(BG);

	};
	/**
	 * 延长前台锁有效期。
	 * @param {number} timeout - 超时时间（毫秒）。
	 * @returns {WinJS.Promise<void>} 返回 Promise。
	 */
	ExecutionLock.renewForeground = function (timeout) {
		/// <signature helpKeyword="ExecutionLock.renewForeground">
		/// <summary>延长前台锁有效期。</summary>
		/// <param name="timeout" type="Number">超时时间（毫秒）。</param>
		/// <returns type="WinJS.Promise" locid="ExecutionLock.renewForeground_returnValue">
		/// 返回 Promise。
		/// </returns>
		/// </signature>
		return renew(FG, timeout);

	};
	/**
	 * 延长后台锁有效期。
	 * @param {number} timeout - 超时时间（毫秒）。
	 * @returns {WinJS.Promise<void>} 返回 Promise。
	 */
	ExecutionLock.renewBackground = function (timeout) {
		/// <signature helpKeyword="ExecutionLock.renewBackground">
		/// <summary>延长后台锁有效期。</summary>
		/// <param name="timeout" type="Number">超时时间（毫秒）。</param>
		/// <returns type="WinJS.Promise" locid="ExecutionLock.renewBackground_returnValue">
		/// 返回 Promise。
		/// </returns>
		/// </signature>
		return renew(BG, timeout);

	};

	global.ExecutionLock = ExecutionLock;
	var apis = Object.keys(ExecutionLock);
	var ns = [
		"Foreground",
		"Background"
	];
	global.ExecutionLock[ns[0]] = {};
	global.ExecutionLock[ns[1]] = {};
	apis.forEach(function (item, index) {
		var fn = ExecutionLock[item];
		ns.forEach(function (ns, nsi) {
			if (item.indexOf(ns) >= 0) {
				global.ExecutionLock[ns][item.replace(ns, "")] = fn;
			}
		});
	});
})(this);