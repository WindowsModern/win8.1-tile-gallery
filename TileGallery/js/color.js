(function (global) {
	"use strict";
	/**
	 * RGB 颜色视图包装器。
	 * 
	 * 该类是 {@link Color} 的一个视图对象，
	 * 允许通过 RGB 模式访问或修改颜色。
	 *
	 * 注意：
	 * - 修改 RGB 属性会直接影响原始 Color 对象。
	 * - 该对象不会复制颜色数据。
	 *
	 * @class
	 * @param {Color} parent 父 Color 对象
	 */
	function RGB(parent) {
		/**
		 * 红色通道值
		 * @type {number}
		 * @range 0-255
		 */
		Object.defineProperty(this, "red", {
			get: function () { return parent.red; },
			set: function (value) { parent.red = value; },
			enumerable: true
		});
		/**
		 * 绿色通道值
		 * @type {number}
		 * @range 0-255
		 */
		Object.defineProperty(this, "green", {
			get: function () { return parent.green; },
			set: function (value) { parent.green = value; },
			enumerable: true
		});
		/**
		 * 蓝色通道值
		 * @type {number}
		 * @range 0-255
		 */
		Object.defineProperty(this, "blue", {
			get: function () { return parent.blue; },
			set: function (value) { parent.blue = value; },
			enumerable: true
		});
		/**
		 * 获取 RGB 字符串
		 * @returns {string} rgb(r,g,b)
		 */
		this.toString = function () { return "rgb(" + parent.red + "," + parent.green + "," + parent.blue + ")"; };
		/**
		 * 返回颜色值
		 * @returns {string}
		 */
		this.valueOf = function () { return parent.valueOf(); };
		/**
		 * 转换为其他颜色视图类型
		 *
		 * @param {Function} type 目标类型构造函数，例如 HSL、RGBA
		 * @returns {object}
		 */
		this.convert = function (type) { return new type(parent); };
		/**
		 * 十六进制表示
		 * @type {string}
		 */
		Object.defineProperty(this, "hex", {
			get: function () { return parent.hex; },
			set: function (value) { parent.hex = value; }
		});
		/**
		 * 原始 Color 对象
		 * @type {Color}
		 * @readonly
		 */
		Object.defineProperty(this, "color", {
			get: function () { return parent; }
		});
		/**
		 * 字符串化
		 * @returns {string}
		 */
		this.stringify = function () { return "rgb(" + parent.red + "," + parent.green + "," + parent.blue + ")"; };
	}
	/**
	 * RGBA 颜色视图。
	 *
	 * 在 RGB 视图基础上增加 Alpha 通道。
	 *
	 * @class
	 * @param {Color} parent 父 Color 对象
	 * @extends RGB
	 */
	function RGBA(parent) {
		parent.RGB.constructor.call(this, parent);
		/**
		 * Alpha 透明度通道，越大越不透明
		 * @type {number}
		 * @range 0-255
		 */
		Object.defineProperty(this, "alpha", {
			get: function () { return parent.alpha; },
			set: function (value) { parent.alpha = value; },
			enumerable: true
		});
		/**
		 * 转换为 rgba 字符串
		 * @returns {string}
		 */
		this.toString = function () { return "rgba(" + parent.red + "," + parent.green + "," + parent.blue + "," + (parent.alpha / 255).toFixed(2) + ")"; };
		this.valueOf = function () { return parent.valueOf(); };
		/**
		 * 字符串表示
		 * @returns {string}
		 */
		this.stringify = function () { return "rgba(" + parent.red + "," + parent.green + "," + parent.blue + "," + (parent.alpha / 255).toFixed(2) + ")"; };
	}
	/**
	 * HSL 颜色视图。
	 *
	 * HSL 表示：
	 * - Hue 色调
	 * - Saturation 饱和度
	 * - Lightness 亮度
	 *
	 * 所有属性都会与 RGB 自动同步。
	 *
	 * @class
	 * @param {Color} parent 父 Color 对象
	 * @extends RGB
	 */
	function HSL(parent) {
		parent.RGB.constructor.call(this, parent);
		/**
         * @type {number} 色调 0 - 360
         */
		Object.defineProperty(this, "hue", {
			get: function () {
				var r = parent.red / 255,
                    g = parent.green / 255,
                    b = parent.blue / 255;
				var max = Math.max(r, g, b),
                    min = Math.min(r, g, b);
				var h, s, l = (max + min) / 2;
				if (max == min) {
					h = s = 0; // achromatic
				} else {
					var d = max - min;
					s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
					switch (max) {
						case r:
							h = (g - b) / d + (g < b ? 6 : 0);
							break;
						case g:
							h = (b - r) / d + 2;
							break;
						case b:
							h = (r - g) / d + 4;
							break;
					}
					h /= 6;
				}
				return h * 360;
			},
			set: function (value) {
				var r = parent.red / 255,
                    g = parent.green / 255,
                    b = parent.blue / 255;
				var max = Math.max(r, g, b),
                    min = Math.min(r, g, b);
				var h = value / 360,
                    s = (max == 0 ? 0 : (max - min) / (max + min)),
                    l = (max + min) / 2;
				if (s == 0) {
					r = g = b = l; // achromatic
				} else {
					var hue2rgb = function hue2rgb(p, q, t) {
						if (t < 0) t += 1;
						if (t > 1) t -= 1;
						if (t < 1 / 6) return p + (q - p) * 6 * t;
						if (t < 1 / 2) return q;
						if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
						return p;
					};
					var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
					var p = 2 * l - q;
					r = hue2rgb(p, q, h + 1 / 3);
					g = hue2rgb(p, q, h);
					b = hue2rgb(p, q, h - 1 / 3);
				}
				parent.red = Math.round(r * 255);
				parent.green = Math.round(g * 255);
				parent.blue = Math.round(b * 255);
			},
			enumerable: true
		});
		/**
         * @type {number} 饱和度 0 - 1
         */
		Object.defineProperty(this, "saturation", {
			get: function () {
				var r = parent.red / 255,
                    g = parent.green / 255,
                    b = parent.blue / 255;
				var max = Math.max(r, g, b),
                    min = Math.min(r, g, b);
				var h, s, l = (max + min) / 2;
				if (max == min) {
					s = 0; // achromatic
				} else {
					var d = max - min;
					s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
				}
				return s;
			},
			set: function (value) {
				var r = parent.red / 255,
                    g = parent.green / 255,
                    b = parent.blue / 255;
				var max = Math.max(r, g, b),
                    min = Math.min(r, g, b);
				var h = parent.hue / 360,
                    s = value,
                    l = (max + min) / 2;
				if (s == 0) {
					r = g = b = l; // achromatic
				} else {
					var hue2rgb = function hue2rgb(p, q, t) {
						if (t < 0) t += 1;
						if (t > 1) t -= 1;
						if (t < 1 / 6) return p + (q - p) * 6 * t;
						if (t < 1 / 2) return q;
						if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
						return p;
					};
					var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
					var p = 2 * l - q;
					r = hue2rgb(p, q, h + 1 / 3);
					g = hue2rgb(p, q, h);
					b = hue2rgb(p, q, h - 1 / 3);
				}
				parent.red = Math.round(r * 255);
				parent.green = Math.round(g * 255);
				parent.blue = Math.round(b * 255);
			},
			enumerable: true
		});
		/**
         * @type {number} 亮度 0 - 1
         */
		Object.defineProperty(this, "lightness", {
			get: function () {
				var r = parent.red / 255,
                    g = parent.green / 255,
                    b = parent.blue / 255;
				var max = Math.max(r, g, b),
                    min = Math.min(r, g, b);
				var h, s, l = (max + min) / 2;
				return l;
			},
			set: function (value) {
				var r = parent.red / 255,
                    g = parent.green / 255,
                    b = parent.blue / 255;
				var max = Math.max(r, g, b),
                    min = Math.min(r, g, b);
				var h = parent.hue / 360,
                    s = parent.saturation,
                    l = value;
				if (s == 0) {
					r = g = b = l; // achromatic
				} else {
					var hue2rgb = function hue2rgb(p, q, t) {
						if (t < 0) t += 1;
						if (t > 1) t -= 1;
						if (t < 1 / 6) return p + (q - p) * 6 * t;
						if (t < 1 / 2) return q;
						if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
						return p;
					};
					var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
					var p = 2 * l - q;
					r = hue2rgb(p, q, h + 1 / 3);
					g = hue2rgb(p, q, h);
					b = hue2rgb(p, q, h - 1 / 3);
				}
				parent.red = Math.round(r * 255);
				parent.green = Math.round(g * 255);
				parent.blue = Math.round(b * 255);
			},
			enumerable: true
		});
		this.toString = function () { return "hsl(" + this.hue + "," + (this.saturation * 100).toFixed(2) + "%," + (this.lightness * 100).toFixed(2) + "%)"; };
		this.valueOf = function () { return parent.valueOf(); };
		this.stringify = function () { return "hsl(" + this.hue + "," + (this.saturation * 100).toFixed(2) + "%," + (this.lightness * 100).toFixed(2) + "%)"; };
	}

	function HSLA(parent) {
		parent.HSL.constructor.call(this, parent);
		Object.defineProperty(this, "alpha", {
			get: function () { return parent.alpha; },
			set: function (value) { parent.alpha = value; },
			enumerable: true
		});
		this.toString = function () { return "hsla(" + this.hue + "," + (this.saturation * 100).toFixed(2) + "%," + (this.lightness * 100).toFixed(2) + "%," + (parent.alpha / 255).toFixed(2) + ")"; };
		this.valueOf = function () { return parent.valueOf(); };
		this.stringify = function () { return "hsla(" + this.hue + "," + (this.saturation * 100).toFixed(2) + "%," + (this.lightness * 100).toFixed(2) + "%," + (parent.alpha / 255).toFixed(2) + ")"; };
	}

	function HWB(parent) {
		parent.RGB.constructor.call(this, parent);
		/**
         * @type {number} 色调 0 - 360
         */
		Object.defineProperty(this, "hue", {
			get: function () {
				var r = parent.red / 255,
                    g = parent.green / 255,
                    b = parent.blue / 255;
				var max = Math.max(r, g, b),
                    min = Math.min(r, g, b);
				var h, w, b = (max + min) / 2;
				if (max == min) {
					h = w = 0; // achromatic
				} else {
					var d = max - min;
					w = (max == 0 ? 0 : d / max);
					switch (max) {
						case r:
							h = (g - b) / d + (g < b ? 6 : 0);
							break;
						case g:
							h = (b - r) / d + 2;
							break;
						case b:
							h = (r - g) / d + 4;
							break;
					}
					h /= 6;
				}
				return h * 360;
			},
			set: function (value) {
				var r = parent.red / 255,
                    g = parent.green / 255,
                    b = parent.blue / 255;
				var max = Math.max(r, g, b),
                    min = Math.min(r, g, b);
				var h = value / 360,
                    w = parent.white,
                    b = (1 - w) * max;
				if (max == min) {
					r = g = b = max; // achromatic
				} else {
					var hue2rgb = function hue2rgb(p, q, t) {
						if (t < 0) t += 1;
						if (t > 1) t -= 1;
						if (t < 1 / 6) return p + (q - p) * 6 * t;
						if (t < 1 / 2) return q;
						if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
						return p;
					};
					var q = b < 0.5 ? b * (1 + w) : b + w - b * w;
					var p = 2 * b - q;
					r = hue2rgb(p, q, h + 1 / 3);
					g = hue2rgb(p, q, h);
					b = hue2rgb(p, q, h - 1 / 3);
				}
				parent.red = Math.round(r * 255);
				parent.green = Math.round(g * 255);
				parent.blue = Math.round(b * 255);
			},
			enumerable: true
		});
		/**
         * @type {number} 白色分量 0 - 1
         */
		Object.defineProperty(this, "white", {
			get: function () {
				var r = parent.red / 255,
                    g = parent.green / 255,
                    b = parent.blue / 255;
				var max = Math.max(r, g, b),
                    min = Math.min(r, g, b);
				var h, w, b = (max + min) / 2;
				if (max == min) {
					w = 0; // achromatic
				} else {
					var d = max - min;
					w = (max == 0 ? 0 : d / max);
				}
				return w;
			},
			set: function (value) {
				var r = parent.red / 255,
                    g = parent.green / 255,
                    b = parent.blue / 255;
				var max = Math.max(r, g, b),
                    min = Math.min(r, g, b);
				var h = parent.hue / 360,
                    w = value,
                    b = (1 - w) * max;
				if (max == min) {
					r = g = b = max; // achromatic
				} else {
					var hue2rgb = function hue2rgb(p, q, t) {
						if (t < 0) t += 1;
						if (t > 1) t -= 1;
						if (t < 1 / 6) return p + (q - p) * 6 * t;
						if (t < 1 / 2) return q;
						if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
						return p;
					};
					var q = b < 0.5 ? b * (1 + w) : b + w - b * w;
					var p = 2 * b - q;
					r = hue2rgb(p, q, h + 1 / 3);
					g = hue2rgb(p, q, h);
					b = hue2rgb(p, q, h - 1 / 3);
				}
				parent.red = Math.round(r * 255);
				parent.green = Math.round(g * 255);
				parent.blue = Math.round(b * 255);
			},
			enumerable: true
		});
		Object.defineProperty(this, "black", {
			get: function () {
				var r = parent.red / 255,
                    g = parent.green / 255,
                    b = parent.blue / 255;
				var max = Math.max(r, g, b),
                    min = Math.min(r, g, b);
				var h, w, b = (max + min) / 2;
				if (max == min) {
					w = 0; // achromatic
				} else {
					var d = max - min;
					w = (max == 0 ? 0 : d / max);
				}
				return 1 - w;
			},
			set: function (value) {
				var r = parent.red / 255,
                    g = parent.green / 255,
                    b = parent.blue / 255;
				var max = Math.max(r, g, b),
                    min = Math.min(r, g, b);
				var h = parent.hue / 360,
                    w = 1 - value,
                    b = (1 - w) * max;
				if (max == min) {
					r = g = b = max; // achromatic
				} else {
					var hue2rgb = function hue2rgb(p, q, t) {
						if (t < 0) t += 1;
						if (t > 1) t -= 1;
						if (t < 1 / 6) return p + (q - p) * 6 * t;
						if (t < 1 / 2) return q;
						if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
						return p;
					};
					var q = b < 0.5 ? b * (1 + w) : b + w - b * w;
					var p = 2 * b - q;
					r = hue2rgb(p, q, h + 1 / 3);
					g = hue2rgb(p, q, h);
					b = hue2rgb(p, q, h - 1 / 3);
				}
				parent.red = Math.round(r * 255);
				parent.green = Math.round(g * 255);
				parent.blue = Math.round(b * 255);
			},
			enumerable: true
		});
		Object.defineProperty(this, "alpha", {
			get: function () { return parent.alpha; },
			set: function (value) { parent.alpha = value; },
			enumerable: true
		});
		this.toString = function () {
			if (parent.alpha == 255) {
				return "hwb(" + this.hue + "," + (this.white * 100).toFixed(2) + "%," + (this.black * 100).toFixed(2) + "%)";
			} else {
				return "hwb(" + this.hue + "," + (this.white * 100).toFixed(2) + "%," + (this.black * 100).toFixed(2) + "% / " + (parent.alpha / 255).toFixed(2) + ")";
			}
		};
		this.valueOf = function () { return parent.valueOf(); };
		this.stringify = function () {
			if (parent.alpha == 255) {
				return "hwb(" + this.hue + "," + (this.white * 100).toFixed(2) + "%," + (this.black * 100).toFixed(2) + "%)";
			} else {
				return "hwb(" + this.hue + "," + (this.white * 100).toFixed(2) + "%," + (this.black * 100).toFixed(2) + "% / " + (parent.alpha / 255).toFixed(2) + ")";
			}
		};
	}

	/**
	 * 颜色对象。
	 *
	 * 支持以下颜色模型：
	 *
	 * - RGB
	 * - RGBA
	 * - HSL
	 * - HSLA
	 * - HWB
	 *
	 * 并提供：
	 *
	 * - CSS 字符串转换
	 * - Windows.UI.Color 互操作
	 * - 颜色混合
	 * - 亮度调整
	 * - 对比度计算
	 *
	 * @class
	 *
	 * @param {number} red 红色通道 (0-255)
	 * @param {number} green 绿色通道 (0-255)
	 * @param {number} blue 蓝色通道 (0-255)
	 * @param {number} [alpha=255] 透明度 (0-255)
	 *
	 * @example
	 * var c = new Color(255,0,0);
	 *
	 * @example
	 * var c = Color.parse("#ff0000");
	 */
	function Color(red, green, blue, alpha) {
		this._red = red & 0xFF;
		this._green = green & 0xFF;
		this._blue = blue & 0xFF;
		this._alpha = (typeof alpha === "undefined") ? 255 : (alpha & 0xFF);

		// 兼容 Windows.UI.Color 的属性
		// Windows.UI.Color 使用 ARGB 格式
		Object.defineProperty(this, "rgbData", {
			get: function () { return (this._alpha << 24) | (this._red << 16) | (this._green << 8) | this._blue; },
			set: function (value) {
				this._alpha = (value >> 24) & 0xFF;
				this._red = (value >> 16) & 0xFF;
				this._green = (value >> 8) & 0xFF;
				this._blue = value & 0xFF;
			},
			enumerable: true
		});

		// 红色通道
		Object.defineProperty(this, "red", {
			get: function () { return this._red; },
			set: function (value) { this._red = value & 0xFF; },
			enumerable: true
		});

		// 绿色通道
		Object.defineProperty(this, "green", {
			get: function () { return this._green; },
			set: function (value) { this._green = value & 0xFF; },
			enumerable: true
		});

		// 蓝色通道
		Object.defineProperty(this, "blue", {
			get: function () { return this._blue; },
			set: function (value) { this._blue = value & 0xFF; },
			enumerable: true
		});

		// Alpha 通道单独存储
		Object.defineProperty(this, "alpha", {
			get: function () { return this._alpha; },
			set: function (value) { this._alpha = value & 0xFF; },
			enumerable: true
		});

		// hex 属性
		Object.defineProperty(this, "hex", {
			get: function () {
				function padZero(str, length) {
					while (str.length < length) str = "0" + str;
					return str;
				}
				var r = padZero(this.red.toString(16), 2),
                    g = padZero(this.green.toString(16), 2),
                    b = padZero(this.blue.toString(16), 2),
                    a = padZero(this.alpha.toString(16), 2);
				return this.alpha === 255 ? "#" + r + g + b : "#" + r + g + b + a;
			},
			set: function (value) {
				var hex = value.replace(/^#/, "");
				if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
				if (hex.length === 6) hex = hex + "ff";
				if (hex.length === 8) {
					this.red = parseInt(hex.substr(0, 2), 16);
					this.green = parseInt(hex.substr(2, 2), 16);
					this.blue = parseInt(hex.substr(4, 2), 16);
					this.alpha = parseInt(hex.substr(6, 2), 16);
				}
			},
			enumerable: true
		});
		/**
		 * WCAG 相对亮度（Relative Luminance）
		 * 
		 * 范围：0 - 1
		 * 0 = 完全黑
		 * 1 = 完全白
		 * 
		 * 算法来源：
		 * WCAG 2.1 §1.4.3 Contrast (Minimum)
		 * https://www.w3.org/TR/WCAG21/#dfn-relative-luminance
		 * 
		 * 计算步骤：
		 * 1. 将 RGB 从 0-255 转换到 0-1
		 * 2. 进行 sRGB gamma 校正
		 * 3. 使用加权公式计算亮度
		 * 
		 * 该值可用于：
		 * - 自动选择黑/白前景色
		 * - 计算颜色对比度
		 * - UI 可读性判断
		 * 
		 * @name Color#luminance
		 * @type {number}
		 * @readonly
		 */
		Object.defineProperty(this, "luminance", {
			get: function () {

				function channel(c) {
					c = c / 255;

					if (c <= 0.03928) {
						return c / 12.92;
					}

					return Math.pow((c + 0.055) / 1.055, 2.4);
				}

				var r = channel(this.red);
				var g = channel(this.green);
				var b = channel(this.blue);

				return 0.2126 * r + 0.7152 * g + 0.0722 * b;

			},
			enumerable: true
		});
		/**
		 * 感知灰度值（0-1）
		 * 
		 * 实际上等同于 WCAG Relative Luminance。
		 * 保留该属性是为了语义上的“灰度”用途。
		 * 
		 * @name Color#gray
		 * @type {number}
		 * @readonly
		 */
		Object.defineProperty(this, "gray", {
			get: function () {
				return this.luminance;
			},
			enumerable: true
		});
		this.toString = function () { return this.hex; };
		this.valueOf = function () {
			function padZero(str, length) {
				while (str.length < length) str = "0" + str;
				return str;
			}
			var r = padZero(this.red.toString(16), 2),
                g = padZero(this.green.toString(16), 2),
                b = padZero(this.blue.toString(16), 2),
                a = padZero(this.alpha.toString(16), 2);
			return "#" + r + g + b + a;
		};

		this.RGB = new RGB(this);
		this.RGBA = new RGBA(this);
		this.HSL = new HSL(this);
		this.HSLA = new HSLA(this);
		this.HWB = new HWB(this);
		this.stringify = function () { return this.hex; };
	}

	/**
	 * 预定义颜色常量。
	 *
	 * @static
	 * @readonly
	 * @type {Object<string, Color>}
	 */
	Color.Const = {
		white: new Color(255, 255, 255),
		black: new Color(0, 0, 0),
		red: new Color(255, 0, 0),
		green: new Color(0, 255, 0),
		blue: new Color(0, 0, 255),
		yellow: new Color(255, 255, 0),
		cyan: new Color(0, 255, 255),
		magenta: new Color(255, 0, 255),
		transparent: new Color(0, 0, 0, 0),
	};

	/**
     * 内部辅助函数：使用 IE11 浏览器的 canvas 来解析颜色
     * @param {string} colorString 颜色字符串
     * @returns {object|null} 返回 {r, g, b, a} 对象或 null
     */
	Color._parseColorByCanvas = function (colorString) {
		try {
			var canvas = document.createElement('canvas');
			canvas.width = 1;
			canvas.height = 1;
			var ctx = canvas.getContext('2d');
			ctx.fillStyle = colorString;
			ctx.fillRect(0, 0, 1, 1);

			var imageData = ctx.getImageData(0, 0, 1, 1);
			var data = imageData.data;

			return {
				r: data[0],
				g: data[1],
				b: data[2],
				a: data[3]
			};
		} catch (e) {
			return null;
		}
	};

	/**
	 * 解析 CSS 颜色字符串。
	 *
	 * 支持以下格式：
	 *
	 * - #RGB
	 * - #RRGGBB
	 * - #RRGGBBAA
	 * - rgb(r,g,b)
	 * - rgba(r,g,b,a)
	 * - hsl(h,s%,l%)
	 * - hsla(h,s%,l%,a)
	 * - CSS 颜色名称
	 *
	 * @static
	 * @param {string} str 颜色字符串
	 * @returns {Color}
	 *
	 * @throws {Error} 无法解析颜色
	 */
	Color.parse = function (str) {
		if (!str) {
			throw new Error("颜色字符串不能为空");
		}

		str = str.trim().toLowerCase();

		// 尝试使用 canvas 解析（支持 IE11 所有的 CSS 颜色格式）
		var canvasResult = Color._parseColorByCanvas(str);
		if (canvasResult && (canvasResult.r !== 0 || canvasResult.g !== 0 || canvasResult.b !== 0 || canvasResult.a !== 0 || str === 'black')) {
			return new Color(canvasResult.r, canvasResult.g, canvasResult.b, canvasResult.a);
		}

		// 备选方案：手动解析十六进制和标准格式

		// 十六进制格式: #RGB, #RRGGBB, #RRGGBBAA
		if (str.charAt(0) === '#') {
			var hex = str.substring(1);
			var r, g, b, a = 255;

			if (hex.length === 3) {
				// #RGB 格式
				r = parseInt(hex[0] + hex[0], 16);
				g = parseInt(hex[1] + hex[1], 16);
				b = parseInt(hex[2] + hex[2], 16);
			} else if (hex.length === 6) {
				// #RRGGBB 格式
				r = parseInt(hex.substring(0, 2), 16);
				g = parseInt(hex.substring(2, 4), 16);
				b = parseInt(hex.substring(4, 6), 16);
			} else if (hex.length === 8) {
				// #RRGGBBAA 格式
				r = parseInt(hex.substring(0, 2), 16);
				g = parseInt(hex.substring(2, 4), 16);
				b = parseInt(hex.substring(4, 6), 16);
				a = parseInt(hex.substring(6, 8), 16);
			} else {
				throw new Error("无效的十六进制颜色格式: " + str);
			}

			return new Color(r, g, b, a);
		}

		// RGB/RGBA 格式: rgb(r, g, b) 或 rgba(r, g, b, a)
		var rgbMatch = str.match(/^rgba?\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+))?\s*\)$/);
		if (rgbMatch) {
			var r = parseInt(rgbMatch[1], 10);
			var g = parseInt(rgbMatch[2], 10);
			var b = parseInt(rgbMatch[3], 10);
			var a = rgbMatch[4] !== undefined ? Math.round(parseFloat(rgbMatch[4]) * 255) : 255;

			return new Color(r, g, b, a);
		}

		// HSL/HSLA 格式: hsl(h, s%, l%) 或 hsla(h, s%, l%, a)
		var hslMatch = str.match(/^hsla?\s*\(\s*([\d.]+)\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%\s*(?:,\s*([\d.]+))?\s*\)$/);
		if (hslMatch) {
			var h = parseFloat(hslMatch[1]) / 360;
			var s = parseFloat(hslMatch[2]) / 100;
			var l = parseFloat(hslMatch[3]) / 100;
			var a = hslMatch[4] !== undefined ? Math.round(parseFloat(hslMatch[4]) * 255) : 255;

			// HSL 转 RGB
			var r, g, b;

			function hue2rgb(p, q, t) {
				if (t < 0) t += 1;
				if (t > 1) t -= 1;
				if (t < 1 / 6) return p + (q - p) * 6 * t;
				if (t < 1 / 2) return q;
				if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
				return p;
			}

			if (s === 0) {
				r = g = b = l; // achromatic
			} else {
				var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
				var p = 2 * l - q;
				r = hue2rgb(p, q, h + 1 / 3);
				g = hue2rgb(p, q, h);
				b = hue2rgb(p, q, h - 1 / 3);
			}

			return new Color(Math.round(r * 255), Math.round(g * 255), Math.round(b * 255), a);
		}

		// 如果都解析失败，抛出异常
		throw new Error("无法解析颜色字符串: " + str);
	};

	/**
     * 从十六进制字符串解析颜色
     * @param {string} hexStr 十六进制颜色字符串，如 "#FF0000" 或 "FF0000"
     * @returns {Color} 解析得到的颜色对象
     */
	Color.parseHex = function (hexStr) {
		var hex = hexStr.replace(/^#/, "");
		var r, g, b, a = 255;

		if (hex.length === 3) {
			// 简写形式 #RGB
			r = parseInt(hex[0] + hex[0], 16);
			g = parseInt(hex[1] + hex[1], 16);
			b = parseInt(hex[2] + hex[2], 16);
		} else if (hex.length === 6) {
			// 标准形式 #RRGGBB
			r = parseInt(hex.substr(0, 2), 16);
			g = parseInt(hex.substr(2, 2), 16);
			b = parseInt(hex.substr(4, 2), 16);
		} else if (hex.length === 8) {
			// 带透明度 #RRGGBBAA
			r = parseInt(hex.substr(0, 2), 16);
			g = parseInt(hex.substr(2, 2), 16);
			b = parseInt(hex.substr(4, 2), 16);
			a = parseInt(hex.substr(6, 2), 16);
		} else {
			throw new Error("无效的十六进制颜色格式: " + hexStr);
		}

		return new Color(r, g, b, a);
	};

	/**
     * 从 RGB 值解析颜色
     * @param {number} r 红色值 0-255
     * @param {number} g 绿色值 0-255
     * @param {number} b 蓝色值 0-255
     * @param {number} a 透明度 0-255 (可选)
     * @returns {Color} 颜色对象
     */
	Color.fromRGB = function (r, g, b, a) {
		return new Color(r, g, b, typeof a === "number" ? a : 255);
	};

	/**
     * 从 HSL 值解析颜色
     * @param {number} h 色调 0-360
     * @param {number} s 饱和度 0-100
     * @param {number} l 亮度 0-100
     * @param {number} a 透明度 0-255 (可选)
     * @returns {Color} 颜色对象
     */
	Color.fromHSL = function (h, s, l, a) {
		h = h / 360;
		s = s / 100;
		l = l / 100;

		var r, g, b;

		function hue2rgb(p, q, t) {
			if (t < 0) t += 1;
			if (t > 1) t -= 1;
			if (t < 1 / 6) return p + (q - p) * 6 * t;
			if (t < 1 / 2) return q;
			if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
			return p;
		}

		if (s === 0) {
			r = g = b = l; // achromatic
		} else {
			var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
			var p = 2 * l - q;
			r = hue2rgb(p, q, h + 1 / 3);
			g = hue2rgb(p, q, h);
			b = hue2rgb(p, q, h - 1 / 3);
		}

		return new Color(Math.round(r * 255), Math.round(g * 255), Math.round(b * 255), typeof a === "number" ? a : 255);
	};

	/**
     * 从 Windows.UI.Color 对象创建包装器
     * @param {Windows.UI.Color} winColor Windows.UI.Color 对象
     * @returns {Color} 颜色对象
     */
	Color.fromWinColor = function (winColor) {
		return new Color(winColor.r, winColor.g, winColor.b, winColor.a);
	};

	/**
     * 转换为 Windows.UI.Color 格式的对象
     * @returns {object} 包含 {a, r, g, b} 的对象
     */
	Color.prototype.toWinColor = function () {
		return Windows.UI.ColorHelper.fromArgb(this.alpha, this.red, this.green, this.blue);
	};

	/**
     * 获取适合背景颜色的前景文字颜色
     * @param {Color} backgroundColor 背景颜色
     * @param {Color[]} foregroundColorArray 候选前景颜色数组
     * @returns {Color} 最合适的前景颜色
     */
	Color.getSuitableForegroundTextColor = function (backgroundColor, foregroundColorArray) {

		function gammaCorrect(c) {
			c /= 255;
			if (c <= 0.03928) return c / 12.92;
			return Math.pow((c + 0.055) / 1.055, 2.4);
		}

		function relativeLuminance(color) {
			var R = gammaCorrect(color.red);
			var G = gammaCorrect(color.green);
			var B = gammaCorrect(color.blue);
			return 0.2126 * R + 0.7152 * G + 0.0722 * B;
		}

		function blendWithWhite(color) {
			var a = (color.alpha !== undefined ? color.alpha : 255) / 255;
			return {
				red: color.red * a + 255 * (1 - a),
				green: color.green * a + 255 * (1 - a),
				blue: color.blue * a + 255 * (1 - a),
				alpha: 255
			};
		}

		// 计算 RGB 欧氏距离，衡量色差
		function colorDistance(c1, c2) {
			var dr = c1.red - c2.red;
			var dg = c1.green - c2.green;
			var db = c1.blue - c2.blue;
			return Math.sqrt(dr * dr + dg * dg + db * db);
		}

		var bg = blendWithWhite(backgroundColor);
		var bgL = relativeLuminance(bg);

		var bestScore = -Infinity;
		var bestColor = null;

		for (var i = 0; i < foregroundColorArray.length; i++) {
			var fg = foregroundColorArray[i];
			var fgBlended = blendWithWhite(fg);
			var fgL = relativeLuminance(fgBlended);

			// 亮度差
			var lumDiff = Math.abs(fgL - bgL); // 0~1

			// 色彩差（RGB欧氏距离，0~441）
			var colorDiff = colorDistance(fgBlended, bg) / Math.sqrt(3 * 255 * 255);

			// 综合得分
			// 高亮度差 + 色彩差更高 → 得分高
			// 同时适当惩罚过暗颜色
			var score = lumDiff * 0.6 + colorDiff * 0.4;

			// 轻微惩罚过深颜色（背景浅色时）
			if (bgL > 0.8 && fgL < 0.3) score -= 0.1;
			// 轻微惩罚过浅颜色（背景深色时）
			if (bgL < 0.2 && fgL > 0.9) score -= 0.05;

			if (score > bestScore) {
				bestScore = score;
				bestColor = fg;
			}
		}

		return bestColor;
	};

	/**
	 * 混合两个颜色。
	 *
	 * @static
	 * @param {Color} color1 第一个颜色
	 * @param {Color} color2 第二个颜色
	 * @param {number} ratio 混合比例 (0-1)
	 *
	 * @returns {Color}
	 */
	Color.mix = function (color1, color2, ratio) {
		ratio = Math.max(0, Math.min(1, ratio));
		var r = Math.round(color1.red * (1 - ratio) + color2.red * ratio);
		var g = Math.round(color1.green * (1 - ratio) + color2.green * ratio);
		var b = Math.round(color1.blue * (1 - ratio) + color2.blue * ratio);
		var a = Math.round(color1.alpha * (1 - ratio) + color2.alpha * ratio);
		return new Color(r, g, b, a);
	};

	/**
	 * 调整颜色亮度。
	 *
	 * @static
	 * @param {Color} color 原始颜色
	 * @param {number} factor 亮度因子
	 *
	 * 说明：
	 * - 0.5 变暗
	 * - 1 不变
	 * - 1.5 变亮
	 *
	 * @returns {Color}
	 */
	Color.adjustBrightness = function (color, factor) {
		var r = Math.round(color.red * factor);
		var g = Math.round(color.green * factor);
		var b = Math.round(color.blue * factor);
		r = Math.max(0, Math.min(255, r));
		g = Math.max(0, Math.min(255, g));
		b = Math.max(0, Math.min(255, b));
		return new Color(r, g, b, color.alpha);
	};

	/**
	 * 获取颜色反色。
	 *
	 * @static
	 * @param {Color} color 原始颜色
	 * @returns {Color}
	 */
	Color.invert = function (color) {
		return new Color(255 - color.red, 255 - color.green, 255 - color.blue, color.alpha);
	};

	/**
	 * 转换为 CSS 颜色字符串。
	 *
	 * 支持格式：
	 *
	 * - hex
	 * - rgb
	 * - rgba
	 * - hsl
	 * - hsla
	 *
	 * @param {string} [format="hex"]
	 * @returns {string}
	 */
	Color.prototype.toCSSString = function (format) {
		format = format || 'hex';

		switch (format) {
			case 'hex':
				return this.hex;
			case 'rgb':
				return "rgb(" + this.red + "," + this.green + "," + this.blue + ")";
			case 'rgba':
				return "rgba(" + this.red + "," + this.green + "," + this.blue + "," + (this.alpha / 255).toFixed(2) + ")";
			case 'hsl':
				return "hsl(" + this.HSL.hue + "," + (this.HSL.saturation * 100).toFixed(2) + "%," + (this.HSL.lightness * 100).toFixed(2) + "%)";
			case 'hsla':
				return "hsla(" + this.HSL.hue + "," + (this.HSL.saturation * 100).toFixed(2) + "%," + (this.HSL.lightness * 100).toFixed(2) + "%," + (this.alpha / 255).toFixed(2) + ")";
			default:
				return this.hex;
		}
	};

	// 导出到全局作用域
	if (typeof module !== 'undefined' && module.exports) {
		module.exports = { Color: Color };
	} else {
		global.Color = Color;
	}

})(this);