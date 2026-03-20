/// <reference path="//Microsoft.WinJS.2.0/js/base.js" />
(function (global) {
	"use strict";
	var wrt = Windows;
	var imaging = wrt.Graphics.Imaging;
	var storage = wrt.Storage;
	var enum_encoder = imaging.BitmapEncoder;
	/**
	 * 图像上下文对象
	 * @typedef {Object} ImageContext
	 * @property {Windows.Storage.StorageFile} file 原始文件对象
	 * @property {Windows.Storage.Streams.IRandomAccessStream} stream 文件流
	 * @property {Windows.Graphics.Imaging.BitmapDecoder} decoder 位图解码器
	 * @property {Windows.Graphics.Imaging.SoftwareBitmap} softwareBitmap 当前位图数据
	 * @property {Number} width 当前图像宽度
	 * @property {Number} height 当前图像高度
	 * @property {Function} close 释放资源方法
	 */
	/**
	 * 创建图像处理上下文对象
	 * @returns {ImageContext} 图像上下文对象
	 * @remarks 创建空上下文，不分配任何 WinRT 位图资源，无需释放。
	 */
	function createContext() {
		return {
			/** @type {Windows.Storage.StorageFile} */
			file: null,
			/** @type {Windows.Storage.Streams.IRandomAccessStream} */
			stream: null,
			/** @type {Windows.Graphics.Imaging.BitmapDecoder} */
			decoder: null,
			/** @type {Windows.Graphics.Imaging.SoftwareBitmap} */
			softwareBitmap: null,
			/** @type {Number} 图像宽度 */
			width: 0,
			/** @type {Number} 图像高度 */
			height: 0,
			/**
			 * 释放图像上下文占用的系统资源
			 * @returns {void}
			 * @remarks 释放当前 SoftwareBitmap 与 Stream。
			 *          必须在图像处理完成后手动调用，否则可能导致内存泄漏。
			 */
			close: function () {
				if (this.softwareBitmap) {
					try { this.softwareBitmap.close(); } catch (e) { }
					this.softwareBitmap = null;
				}
				if (this.stream) {
					try { this.stream.close(); } catch (e) { }
					this.stream = null;
				}
				this.decoder = null;
				this.file = null;
			}
		};
	}
	/**
	 * 图像处理工具类
	 * @namespace ImageUtils
	 */
	global.ImageUtils = {
		/**
		 * 从文件路径读取图像
		 * @param {String} path 文件完整路径
		 * @returns {WinJS.Promise.<ImageContext>} 返回图像上下文
		 * @remarks 创建新的 SoftwareBitmap 和 Stream。
		 *          调用方必须在使用完成后调用 ctx.close() 释放资源。
		 */
		readFromPath: function (path) {
			/// <signature helpKeyword="ImageUtils.readFromPath">
			/// <summary>
			/// 从文件路径读取图像并创建新的图像上下文。
			/// 会创建新的 SoftwareBitmap 与文件流。
			/// </summary>
			/// <param name="path" type="String">
			/// 图像文件完整路径。
			/// </param>
			/// <returns type="WinJS.Promise">
			/// Promise&lt;ImageContext&gt;。
			/// 调用方必须在使用完成后调用 ctx.close() 释放资源。
			/// </returns>
			/// </signature>
			return storage.StorageFile.getFileFromPathAsync(path)
				.then(function (file) {
					return global.ImageUtils.read(file);
				});
		},
		/**
		 * 从 StorageFile 读取图像
		 * @param {Windows.Storage.StorageFile} file 图像文件
		 * @returns {WinJS.Promise.<ImageContext>} 返回图像上下文
		 * @remarks 创建新的 SoftwareBitmap 与文件流。
		 *          旧上下文不会自动释放，调用方必须负责 ctx.close()。
		 */
		read: function (file) {
			/// <signature helpKeyword="ImageUtils.read">
			/// <summary>
			/// 从 StorageFile 读取图像并创建新的 SoftwareBitmap。
			/// 会创建新的文件流与位图资源。
			/// </summary>
			/// <param name="file" type="Windows.Storage.StorageFile">
			/// 图像文件对象。
			/// </param>
			/// <returns type="WinJS.Promise">
			/// Promise&lt;ImageContext&gt;。
			/// 必须在处理完成后调用 ctx.close() 释放资源。
			/// </returns>
			/// </signature>
			var ctx = createContext();
			ctx.file = file;
			return file.openAsync(storage.FileAccessMode.read)
				.then(function (stream) {
					ctx.stream = stream;
					return imaging.BitmapDecoder.createAsync(stream);
				})
				.then(function (decoder) {
					ctx.decoder = decoder;
					ctx.width = decoder.pixelWidth;
					ctx.height = decoder.pixelHeight;
					return decoder.getSoftwareBitmapAsync();
				})
				.then(function (softwareBitmap) {
					ctx.softwareBitmap = softwareBitmap;
					return ctx;
				});
		},
		/**
		 * 裁剪图像
		 * @param {ImageContext} ctx 图像上下文
		 * @param {Number} x 起始 X 坐标
		 * @param {Number} y 起始 Y 坐标
		 * @param {Number} width 裁剪宽度
		 * @param {Number} height 裁剪高度
		 * @returns {WinJS.Promise.<ImageContext>} 返回更新后的上下文
		 * @remarks 创建新的 SoftwareBitmap，并替换 ctx.softwareBitmap。
		 *          旧 SoftwareBitmap 不会自动释放，如需避免内存泄漏，
		 *          应在覆盖前手动调用旧 bitmap.close()。
		 */
		crop: function (ctx, x, y, width, height) {
			/// <signature helpKeyword="ImageUtils.cropNew">
			/// <summary>
			/// 裁剪图像并生成新的 ImageContext。
			/// 不修改原 ctx，原 ctx 可继续使用。
			/// </summary>
			/// <param name="ctx" type="ImageContext">
			/// 原始图像上下文。
			/// </param>
			/// <param name="x" type="Number">起始 X 坐标。</param>
			/// <param name="y" type="Number">起始 Y 坐标。</param>
			/// <param name="width" type="Number">裁剪宽度。</param>
			/// <param name="height" type="Number">裁剪高度。</param>
			/// <returns type="WinJS.Promise">
			/// Promise&lt;ImageContext&gt; 新的裁剪图像上下文。
			/// </returns>
			/// </signature>
			var newCtx = createContext();

			var imaging = Windows.Graphics.Imaging;
			var streams = Windows.Storage.Streams;

			var inSb = ctx.softwareBitmap;

			var memStream = new streams.InMemoryRandomAccessStream();

			return imaging.BitmapEncoder.createAsync(
				imaging.BitmapEncoder.pngEncoderId,
				memStream
			).then(function (encoder) {

				encoder.setSoftwareBitmap(inSb);

				encoder.bitmapTransform.bounds = {
					x: Math.round(x),
					y: Math.round(y),
					width: Math.round(width),
					height: Math.round(height)
				};

				return encoder.flushAsync();
			})
			.then(function () {
				memStream.seek(0);

				return imaging.BitmapDecoder.createAsync(memStream);
			})
			.then(function (decoder) {

				return decoder.getSoftwareBitmapAsync(
					inSb.bitmapPixelFormat,
					inSb.bitmapAlphaMode
				);
			})
			.then(function (croppedSb) {

				newCtx.softwareBitmap = croppedSb;
				newCtx.width = Math.round(width);
				newCtx.height = Math.round(height);

				return newCtx;
			});
		},
		/**
		 * 缩放图像
		 * @param {ImageContext} ctx 原始图像上下文
		 * @param {Number} width 目标宽度
		 * @param {Number} height 目标高度
		 * @returns {WinJS.Promise.<ImageContext>} 返回新的缩放后上下文
		 * @remarks
		 * 生成新的 ImageContext，不修改原 ctx。
		 * 原 ctx 可继续使用。
		 */
		scale: function (ctx, width, height) {
			/// <signature helpKeyword="ImageUtils.scaleNew">
			/// <summary>
			/// 缩放图像并生成新的 ImageContext。
			/// 不修改原 ctx，原 ctx 可继续使用。
			/// </summary>
			/// <param name="ctx" type="ImageContext">
			/// 原始图像上下文。
			/// </param>
			/// <param name="width" type="Number">目标宽度。</param>
			/// <param name="height" type="Number">目标高度。</param>
			/// <returns type="WinJS.Promise">
			/// Promise&lt;ImageContext&gt; 新的缩放图像上下文。
			/// </returns>
			/// </signature>

			var newCtx = createContext();

			var imaging = Windows.Graphics.Imaging;
			var file = ctx.file;

			return file.openAsync(Windows.Storage.FileAccessMode.read)
			.then(function (stream) {

				newCtx.stream = stream;

				return imaging.BitmapDecoder.createAsync(stream);

			})
			.then(function (decoder) {

				newCtx.decoder = decoder;
				newCtx.file = file;

				var transform = new imaging.BitmapTransform();
				transform.scaledWidth = Math.round(width);
				transform.scaledHeight = Math.round(height);

				return decoder.getSoftwareBitmapAsync(
					decoder.bitmapPixelFormat,
					decoder.bitmapAlphaMode,
					transform,
					imaging.ExifOrientationMode.ignoreExifOrientation,
					imaging.ColorManagementMode.doNotColorManage
				);

			})
			.then(function (sb) {

				newCtx.softwareBitmap = sb;

				// 从实际 bitmap 读取尺寸
				newCtx.width = sb.pixelWidth;
				newCtx.height = sb.pixelHeight;

				return newCtx;
			});
		},
		/**
		 * 保存图像
		 * @param {ImageContext} ctx 图像上下文
		 * @param {Windows.Storage.StorageFolder} folder 保存目录
		 * @param {String} filename 文件名
		 * @param {Guid} [encoderId] 编码器 ID（可选）
		 * @returns {WinJS.Promise.<String>} 若是成功返回文件 URL
		 * @remarks 不创建新的 SoftwareBitmap。
		 *          仅创建临时编码器与输出流，保存完成后自动释放输出流。
		 *          不影响 ctx 内部资源。
		 */
		saveAs: function (ctx, folder, filename, encoderId) {
			/// <signature helpKeyword="ImageUtils.saveAs">
			/// <summary>
			/// 将当前 SoftwareBitmap 保存为文件。
			/// 不会创建新的 SoftwareBitmap，也不会修改 ctx。
			/// </summary>
			/// <param name="ctx" type="ImageContext">
			/// 图像上下文。
			/// </param>
			/// <param name="folder" type="Windows.Storage.StorageFolder">
			/// 保存目录。
			/// </param>
			/// <param name="filename" type="String">
			/// 文件名。
			/// </param>
			/// <param name="encoderId" type="Guid" optional="true">
			/// 编码器 ID。
			/// </param>
			/// <returns type="WinJS.Promise">
			/// Promise&lt;String&gt;。
			/// 内部输出流会在保存完成后自动关闭。
			/// </returns>
			/// </signature>
			encoderId = encoderId ||
				(ctx.decoder
					? ctx.decoder.decoderInformation.encoderId
					: imaging.BitmapEncoder.jpegEncoderId);

			return folder.createFileAsync(
				filename,
				storage.CreationCollisionOption.replaceExisting
			)
			.then(function (file) {
				return file.openAsync(storage.FileAccessMode.readWrite)
					.then(function (outStream) {
						return imaging.BitmapEncoder.createAsync(encoderId, outStream)
							.then(function (encoder) {
								encoder.setSoftwareBitmap(ctx.softwareBitmap);
								encoder.isThumbnailGenerated = false;
								return encoder.flushAsync()
									.then(function () {
										outStream.close();
										if (!file) return null;
										var localStatePath = Windows.Storage.ApplicationData.current.localFolder.path;
										var relativePath = file.path.substring(localStatePath.length)
											.replace(/\\/g, '/');
										if (relativePath.charAt(0) === '/') {
											relativePath = relativePath.substring(1);
										}
										return "ms-appdata:///local/" + relativePath;
										return fileUri;
										return file ? file.path : null;
									});
							});
					});
			})
			.then(null, function (err) {
				// 如果出错，wrapError
				return WinJS.Promise.wrapError(err);
			});
		},
		/**
		 * 获取图像宽度
		 * @param {ImageContext} ctx 图像上下文
		 * @returns {Number} 宽度
		 * @remarks 不创建任何资源，不涉及释放。
		 */
		getWidth: function (ctx) {
			/// <signature helpKeyword="ImageUtils.getWidth">
			/// <summary>
			/// 获取图像宽度。
			/// 不创建资源，不涉及释放。
			/// </summary>
			/// <param name="ctx" type="ImageContext">
			/// 图像上下文。
			/// </param>
			/// <returns type="Number">
			/// 当前宽度。
			/// </returns>
			/// </signature>
			return ctx ? ctx.width : 0;
		},
		/**
		 * 获取图像宽度
		 * @param {ImageContext} ctx 图像上下文
		 * @returns {Number} 高度
		 * @remarks 不创建任何资源，不涉及释放。
		 */
		getHeight: function (ctx) {
			/// <signature helpKeyword="ImageUtils.getHeight">
			/// <summary>
			/// 获取图像高度。
			/// 不创建资源，不涉及释放。
			/// </summary>
			/// <param name="ctx" type="ImageContext">
			/// 图像上下文。
			/// </param>
			/// <returns type="Number">
			/// 当前高度。
			/// </returns>
			/// </signature>
			return ctx ? ctx.height : 0;
		},
		/**
		 * 内置编码器 ID 对象
		 * @namespace encoder
		 * @property {Guid} png PNG 编码器 ID
		 * @property {Guid} jpg JPEG 编码器 ID
		 * @property {Guid} bmp BMP 编码器 ID
		 * @property {Guid} jpgxr JPEG XR 编码器 ID
		 * @property {Guid} tiff TIFF 编码器 ID
		 * @property {Guid} gif GIF 编码器 ID
		 */
		encoder: {
			/** @type {Guid} */png: enum_encoder.pngEncoderId,
			/** @type {Guid} JPEG*/jpg: enum_encoder.jpegEncoderId,
			/** @type {Guid} */bmp: enum_encoder.bmpEncoderId,
			/** @type {Guid} JPEG XR*/jpgxr: enum_encoder.jpegXREncoderId,
			/** @type {Guid} */tiff: enum_encoder.tiffEncoderId,
			/** @type {Guid} */gif: enum_encoder.gifEncoderId
		}
	};
	var crypto = Windows.Security.Cryptography;
	var cryptoCore = Windows.Security.Cryptography.Core;
	/**
	 * 计算图像内容的 SHA256 哈希值
	 * @param {ImageContext} ctx 图像上下文
	 * @returns {WinJS.Promise.<String>} 返回十六进制哈希字符串
	 * @remarks 创建临时内存流与编码器。
	 *          不修改 ctx.softwareBitmap。
	 *          内存流在函数结束后由 GC 回收，无需手动释放。
	 */
	global.ImageUtils.computeHash = function (ctx) {
		/// <signature helpKeyword="ImageUtils.computeHash">
		/// <summary>
		/// 计算当前图像内容的 SHA256 哈希值。
		/// 不修改 ctx.softwareBitmap。
		/// </summary>
		/// <param name="ctx" type="ImageContext">
		/// 图像上下文。
		/// </param>
		/// <returns type="WinJS.Promise">
		/// Promise&lt;String&gt;。
		/// 创建临时内存流与编码器，函数结束后自动释放。
		/// </returns>
		/// </signature>
		var memStream = new storage.Streams.InMemoryRandomAccessStream();
		return imaging.BitmapEncoder.createAsync(
			imaging.BitmapEncoder.pngEncoderId,
			memStream
		)
		.then(function (encoder) {
			encoder.setSoftwareBitmap(ctx.softwareBitmap);
			return encoder.flushAsync();
		})
		.then(function () {
			var buffer = new Windows.Storage.Streams.Buffer(memStream.size);
			return memStream.readAsync(
				buffer,
				memStream.size,
				storage.Streams.InputStreamOptions.none
			);
		})
		.then(function (buffer) {
			var hashAlg = cryptoCore.HashAlgorithmProvider.openAlgorithm(
				cryptoCore.HashAlgorithmNames.sha256
			);
			var hashBuffer = hashAlg.hashData(buffer);
			var hashHex = crypto.CryptographicBuffer.encodeToHexString(hashBuffer);
			return hashHex;
		});
	};
})(this);

/// <reference path="//Microsoft.WinJS.2.0/js/base.js" />
(function (global) {
	"use strict";
	var wrt = Windows;
	var imaging = wrt.Graphics.Imaging;
	var storage = wrt.Storage;

	// === 工具函数：判断当前环境是否支持 SoftwareBitmap ===
	function supportSoftwareBitmap() {
		var decoderProto = imaging.BitmapDecoder.prototype;
		return typeof decoderProto.getSoftwareBitmapAsync === "function";
	}

	/**
     * 创建图像处理上下文对象
     * 保留 width/height 只读属性
     */
	function createContext() {
		var _context = {
			file: null,
			stream: null,
			decoder: null,
			softwareBitmap: null, // UWP 为 SoftwareBitmap，8.1 为像素数据对象
			close: function () {
				// UWP softwareBitmap 需释放
				var sb = this.softwareBitmap;
				if (sb && typeof sb.close === "function") {
					try { sb.close(); } catch (e) { }
				}
				if (this.stream) {
					try { this.stream.close(); } catch (e) { }
					this.stream = null;
				}
				this.decoder = null;
				this.file = null;
				this.softwareBitmap = null;
			}
		};
		Object.defineProperty(_context, 'width', {
			get: function () {
				var sb = _context.softwareBitmap;
				// UWP: pixelWidth; 8.1: width
				return sb ? (sb.pixelWidth || sb.width || 0) : 0;
			},
			enumerable: true
		});
		Object.defineProperty(_context, 'height', {
			get: function () {
				var sb = _context.softwareBitmap;
				return sb ? (sb.pixelHeight || sb.height || 0) : 0;
			},
			enumerable: true
		});
		return _context;
	}

	// 用于解码后统一生成 ctx
	function decoderToContext(decoder, ctx) {
		ctx.decoder = decoder;
		// ctx.width/height 由属性自动取，无需赋值
		if (supportSoftwareBitmap()) {
			return decoder.getSoftwareBitmapAsync().then(function (sb) {
				ctx.softwareBitmap = sb;
				return ctx;
			});
		} else {
			return decoder.getPixelDataAsync().then(function (pixelData) {
				var pd = {};
				pd.pixels = pixelData.detachPixelData();
				pd.width = decoder.pixelWidth;
				pd.height = decoder.pixelHeight;
				pd.pixelFormat = decoder.bitmapPixelFormat;
				pd.alphaMode = decoder.bitmapAlphaMode;
				ctx.softwareBitmap = pd;
				return ctx;
			});
		}
	}

	global.ImageUtils = {
		/**
         * 从文件路径读取图像
         */
		readFromPath: function (path) {
			return storage.StorageFile.getFileFromPathAsync(path).then(function (file) {
				return global.ImageUtils.read(file);
			});
		},

		/**
         * 从 StorageFile 读取图像
         */
		read: function (file) {
			if (!file || typeof file.openAsync !== "function") {
				return WinJS.Promise.wrapError(new Error("ImageUtils.read: file无效，无法openAsync。"));
			}
			var ctx = createContext();
			ctx.file = file;
			return file.openAsync(storage.FileAccessMode.read)
                .then(function (stream) {
                	ctx.stream = stream;
                	return imaging.BitmapDecoder.createAsync(stream);
                })
                .then(function (decoder) {
                	return decoderToContext(decoder, ctx);
                });
		},

		/**
         * 裁剪图像
         * 返回新ctx，无file，只保存像素信息
         */
		crop: function (ctx, x, y, width, height) {
			var newCtx = createContext();
			var pixelFormat, alphaMode, baseCtx = ctx;
			var sb = ctx.softwareBitmap;

			function getDecoderForCrop() {
				if (ctx.file && typeof ctx.file.openAsync === "function") {
					return ctx.file.openAsync(storage.FileAccessMode.read)
                        .then(function (stream) {
                        	newCtx.stream = stream;
                        	return imaging.BitmapDecoder.createAsync(stream);
                        });
				} else if (supportSoftwareBitmap()) {
					// 直接用 SoftwareBitmap 实例编码→解码
					var streams = Windows.Storage.Streams;
					var inMemoryStream = new streams.InMemoryRandomAccessStream();
					return imaging.BitmapEncoder.createAsync(imaging.BitmapEncoder.pngEncoderId, inMemoryStream)
                        .then(function (encoder) {
                        	encoder.setSoftwareBitmap(sb);
                        	return encoder.flushAsync().then(function () {
                        		inMemoryStream.seek(0);
                        		return imaging.BitmapDecoder.createAsync(inMemoryStream);
                        	});
                        });
				} else {
					// 8.1且无file，像素只能裁剪 CPU 实现
					return WinJS.Promise.as(null);
				}
			}

			function finishCrop(decoder) {
				if (decoder) {
					var transform = new imaging.BitmapTransform();
					transform.bounds = {
						x: Math.round(x),
						y: Math.round(y),
						width: Math.round(width),
						height: Math.round(height)
					};
					if (supportSoftwareBitmap()) {
						pixelFormat = sb.bitmapPixelFormat || decoder.bitmapPixelFormat;
						alphaMode = sb.bitmapAlphaMode || decoder.bitmapAlphaMode;
						return decoder.getSoftwareBitmapAsync(
                            pixelFormat, alphaMode, transform,
                            imaging.ExifOrientationMode.ignoreExifOrientation,
                            imaging.ColorManagementMode.doNotColorManage
                        ).then(function (croppedSb) {
                        	newCtx.softwareBitmap = croppedSb;
                        	return newCtx;
                        });
					} else {
						pixelFormat = sb.pixelFormat || decoder.bitmapPixelFormat;
						alphaMode = sb.alphaMode || decoder.bitmapAlphaMode;
						return decoder.getPixelDataAsync(
                            pixelFormat, alphaMode, transform,
                            imaging.ExifOrientationMode.ignoreExifOrientation,
                            imaging.ColorManagementMode.doNotColorManage
                        ).then(function (pixelData) {
                        	var p = {};
                        	p.pixels = pixelData.detachPixelData();
                        	p.width = Math.round(width);
                        	p.height = Math.round(height);
                        	p.pixelFormat = pixelFormat;
                        	p.alphaMode = alphaMode;
                        	newCtx.softwareBitmap = p;
                        	return newCtx;
                        });
					}
				} else {
					// 8.1 且无 file：CPU 裁剪
					var orig = sb;
					var stride, bytesPerPixel;
					if (!orig || !orig.pixels) {
						return WinJS.Promise.wrapError(new Error("不支持的裁剪方式"));
					}
					// 假设像素排布连续
					bytesPerPixel = 4; // RGBA8
					stride = orig.width * bytesPerPixel;
					var result = new Uint8Array(width * height * bytesPerPixel);
					for (var row = 0; row < height; ++row) {
						var srcStart = ((row + y) * orig.width + x) * bytesPerPixel;
						var dstStart = row * width * bytesPerPixel;
						result.set(
                            orig.pixels.subarray(srcStart, srcStart + width * bytesPerPixel),
                            dstStart
                        );
					}
					var p = {
						pixels: result,
						width: width,
						height: height,
						pixelFormat: orig.pixelFormat,
						alphaMode: orig.alphaMode
					};
					newCtx.softwareBitmap = p;
					return WinJS.Promise.as(newCtx);
				}
			}

			return getDecoderForCrop().then(finishCrop);
		},

		/**
         * 缩放图像
         */
		scale: function (ctx, width, height) {
			var newCtx = createContext();
			var file = ctx.file, sb = ctx.softwareBitmap;
			var pixelFormat, alphaMode;

			function getDecoderForScale() {
				if (file && typeof file.openAsync === "function") {
					return file.openAsync(storage.FileAccessMode.read)
                        .then(function (stream) {
                        	newCtx.stream = stream;
                        	return imaging.BitmapDecoder.createAsync(stream);
                        });
				} else if (supportSoftwareBitmap()) {
					// UWP: 临时 re-encode softwareBitmap to decoder
					var streams = Windows.Storage.Streams;
					var inMemoryStream = new streams.InMemoryRandomAccessStream();
					return imaging.BitmapEncoder.createAsync(imaging.BitmapEncoder.pngEncoderId, inMemoryStream)
                        .then(function (encoder) {
                        	encoder.setSoftwareBitmap(sb);
                        	return encoder.flushAsync().then(function () {
                        		inMemoryStream.seek(0);
                        		return imaging.BitmapDecoder.createAsync(inMemoryStream);
                        	});
                        });
				} else {
					// 8.1 且无 file，只能CPU缩放
					return WinJS.Promise.as(null);
				}
			}

			function finishScale(decoder) {
				if (decoder) {
					var transform = new imaging.BitmapTransform();
					transform.scaledWidth = Math.round(width);
					transform.scaledHeight = Math.round(height);
					pixelFormat = sb.pixelFormat || decoder.bitmapPixelFormat;
					alphaMode = sb.alphaMode || decoder.bitmapAlphaMode;
					if (supportSoftwareBitmap()) {
						return decoder.getSoftwareBitmapAsync(
                            pixelFormat, alphaMode, transform,
                            imaging.ExifOrientationMode.ignoreExifOrientation,
                            imaging.ColorManagementMode.doNotColorManage
                        ).then(function (sb2) {
                        	newCtx.softwareBitmap = sb2;
                        	return newCtx;
                        });
					} else {
						return decoder.getPixelDataAsync(
                            pixelFormat, alphaMode, transform,
                            imaging.ExifOrientationMode.ignoreExifOrientation,
                            imaging.ColorManagementMode.doNotColorManage
                        ).then(function (pixelData) {
                        	var p = {};
                        	p.pixels = pixelData.detachPixelData();
                        	p.width = Math.round(width);
                        	p.height = Math.round(height);
                        	p.pixelFormat = pixelFormat;
                        	p.alphaMode = alphaMode;
                        	newCtx.softwareBitmap = p;
                        	return newCtx;
                        });
					}
				} else {
					// 8.1 且无 file，像素缩放 (最近邻插值，性能最高)
					var orig = sb;
					if (!orig || !orig.pixels) {
						return WinJS.Promise.wrapError(new Error("不支持的缩放方式"));
					}
					var srcW = orig.width, srcH = orig.height,
                        dstW = Math.round(width), dstH = Math.round(height);
					var bytesPerPixel = 4;
					var srcPixels = orig.pixels, dstPixels = new Uint8Array(dstW * dstH * bytesPerPixel);
					for (var y = 0; y < dstH; ++y) {
						var sy = Math.floor(y * srcH / dstH);
						for (var x = 0; x < dstW; ++x) {
							var sx = Math.floor(x * srcW / dstW);
							var srcIdx = (sy * srcW + sx) * bytesPerPixel;
							var dstIdx = (y * dstW + x) * bytesPerPixel;
							dstPixels[dstIdx] = srcPixels[srcIdx];
							dstPixels[dstIdx + 1] = srcPixels[srcIdx + 1];
							dstPixels[dstIdx + 2] = srcPixels[srcIdx + 2];
							dstPixels[dstIdx + 3] = srcPixels[srcIdx + 3];
						}
					}
					var p = {
						pixels: dstPixels,
						width: dstW,
						height: dstH,
						pixelFormat: orig.pixelFormat,
						alphaMode: orig.alphaMode
					};
					newCtx.softwareBitmap = p;
					return WinJS.Promise.as(newCtx);
				}
			}

			return getDecoderForScale().then(finishScale);
		},

		/**
         * 保存图像
         */
		saveAs: function (ctx, folder, filename, encoderId) {
			encoderId = encoderId ||
                (ctx.decoder && ctx.decoder.decoderInformation ? ctx.decoder.decoderInformation.encoderId : imaging.BitmapEncoder.jpegEncoderId);

			var p = ctx.softwareBitmap;
			return folder.createFileAsync(
                filename,
                storage.CreationCollisionOption.replaceExisting
            )
            .then(function (file) {
            	return file.openAsync(storage.FileAccessMode.readWrite)
                .then(function (outStream) {
                	return imaging.BitmapEncoder.createAsync(encoderId, outStream)
                    .then(function (encoder) {
                    	if (supportSoftwareBitmap() && p && typeof p.close === "function") {
                    		encoder.setSoftwareBitmap(p);
                    	} else {
                    		encoder.setPixelData(
                                p.pixelFormat, p.alphaMode, p.width, p.height, 96, 96, p.pixels
                            );
                    	}
                    	encoder.isThumbnailGenerated = false;
                    	return encoder.flushAsync()
                        .then(function () {
                        	outStream.close();
                        	if (!file) return null;
                        	var localStatePath = Windows.Storage.ApplicationData.current.localFolder.path;
                        	var relativePath = file.path.substring(localStatePath.length)
                                .replace(/\\/g, '/');
                        	if (relativePath.charAt(0) === '/') relativePath = relativePath.substring(1);
                        	return "ms-appdata:///local/" + relativePath;
                        });
                    });
                });
            })
            .then(null, function (err) {
            	return WinJS.Promise.wrapError(err);
            });
		},

		/**
         * 获取图像宽度
         */
		getWidth: function (ctx) {
			return ctx ? ctx.width : 0;
		},
		/**
         * 获取图像高度
         */
		getHeight: function (ctx) {
			return ctx ? ctx.height : 0;
		},

		/**
         * 编码器快捷ID
         */
		encoder: {
			png: imaging.BitmapEncoder.pngEncoderId,
			jpg: imaging.BitmapEncoder.jpegEncoderId,
			bmp: imaging.BitmapEncoder.bmpEncoderId,
			jpgxr: imaging.BitmapEncoder.jpegXREncoderId,
			tiff: imaging.BitmapEncoder.tiffEncoderId,
			gif: imaging.BitmapEncoder.gifEncoderId
		}
	};

	// 哈希
	var crypto = Windows.Security.Cryptography;
	var cryptoCore = Windows.Security.Cryptography.Core;

	global.ImageUtils.computeHash = function (ctx) {
		var memStream = new storage.Streams.InMemoryRandomAccessStream();
		var p = ctx.softwareBitmap;
		return imaging.BitmapEncoder.createAsync(
            imaging.BitmapEncoder.pngEncoderId,
            memStream
        )
        .then(function (encoder) {
        	if (supportSoftwareBitmap() && p && typeof p.close === "function") {
        		encoder.setSoftwareBitmap(p);
        	} else {
        		encoder.setPixelData(
                    p.pixelFormat, p.alphaMode, p.width, p.height, 96, 96, p.pixels
                );
        	}
        	return encoder.flushAsync();
        })
        .then(function () {
        	var buffer = new Windows.Storage.Streams.Buffer(memStream.size);
        	return memStream.readAsync(
                buffer,
                memStream.size,
                storage.Streams.InputStreamOptions.none
            );
        })
        .then(function (buffer) {
        	var hashAlg = cryptoCore.HashAlgorithmProvider.openAlgorithm(
                cryptoCore.HashAlgorithmNames.sha256
            );
        	var hashBuffer = hashAlg.hashData(buffer);
        	var hashHex = crypto.CryptographicBuffer.encodeToHexString(hashBuffer);
        	return hashHex;
        });
	};

	const LARGEWIDTHLIST = [558, 527, 496, 465, 434, 403, 372, 341, 310, 279, 248]; // 大磁贴的宽度、高度，宽磁贴的高度
	const WIDEHEIGHTLIST = [270, 255, 240, 225, 210, 195, 180, 165, 150, 135, 120]; // 宽磁贴的高度
	const FILE_SIZE_200KB = 200 * 1024; // 200KB 对应的字节数
	function getFileSize(folder, filename) {
		return folder.getFileAsync(filename).then(function (file) {
			return file.getBasicPropertiesAsync();
		}).then(function (props) {
			return props.size;
		});
	}
	function isFileSizeMoreThan200KB(folder, filename) {
		return getFileSize(folder, filename).then(function (fileSize) {
			return fileSize > FILE_SIZE_200KB;
		});
	}
	global.ImageUtils.saveAsForTile = function (ctx, folder, filename, encoderId) {
		var returl = "";
		var tsz = "";
		if (ctx.width * 0.5 > ctx.height) tsz = "w";
		else tsz = "l";
		var lastindex = 0;
		for (var i = 0; i < LARGEWIDTHLIST.length; i ++) {
			if (LARGEWIDTHLIST [i] < ctx.width) {
				lastindex = i - 1;
				if (i < 0) i = 0;
				break;
			}
		}
		return ImageUtils.saveAs(ctx, folder, filename, encoderId).then(function (url) {
			returl = url;
			return isFileSizeMoreThan200KB(folder, filename);
		}).then(function (ismore) {
			if (!ismore) return returl;
			else {
				var shrinkfunc = null;
				var promise = (shrinkfunc = function () {
					var scaled = null;
					lastindex++;
					return ImageUtils.scale(
						ctx,
						LARGEWIDTHLIST[lastindex],
						(tsz == "w" ? WIDEHEIGHTLIST : LARGEWIDTHLIST)[lastindex]
					).then(function (img) {
						scaled = img;
						return ImageUtils.saveAs(scaled, folder, filename, encoderId);
					}, function () { scaled = null; }).then(function (url) {
						returl = url;
						try { if (scaled) scaled.close(); } catch (e) { }
						return isFileSizeMoreThan200KB(folder, filename);
					}, function () { try { if (scaled) scaled.close(); } catch (e) { } })
						.then(function (ismorethan) {
							if (!ismorethan) return returl;
						else return shrinkfunc();
					});
				})();
				return promise;
			}
		});
	}
})(this);